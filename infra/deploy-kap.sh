#!/usr/bin/env bash
# Deploys Kitchen Auto Pilot (Laravel API + Next.js web) to the live server, following the redeploy steps in CLAUDE.md.
#
#   bash infra/deploy-kap.sh --dry-run      show every step, change nothing
#   bash infra/deploy-kap.sh                deploy the committed code (HEAD)
#   bash infra/deploy-kap.sh --videos       also upload the KAP class 1 videos and seed their lessons
#   bash infra/deploy-kap.sh --apk=FILE     also put this Android APK behind kitchenfoodconsultant.in/app (Download the app)
#   bash infra/deploy-kap.sh --fcm=FILE     also put the Firebase service account key in place (phone push notifications)
#   bash infra/deploy-kap.sh --env=BREVO_API_KEY=xxx --env=OTP_DRIVER=auto
#                                           also set these keys in the server Laravel .env (a copy is kept first)
#
# Needs the SSH alias `redbean-vps` (key ~/.ssh/redbean_vps). The server is shared with other live sites: this script
# only touches /home/redbean/kap-api, /home/redbean/kap-web, the PM2 app kap-web, php8.4-fpm and one cron line.
# It never overwrites .env, .env.production.local, database.sqlite or the videos: none of them are in git, so
# `git archive` does not carry them. The SQLite file is copied to database.before-deploy-<time>.sqlite first.
set -euo pipefail

HOST=redbean-vps
API=/home/redbean/kap-api
WEB=/home/redbean/kap-web
SITE=https://kitchenfoodconsultant.in
ROOT=$(cd "$(dirname "$0")/.." && pwd)
VIDEOS=("$ROOT/backend/storage/app/private/videos/kap-class1-a.mp4" "$ROOT/backend/storage/app/private/videos/kap-class1-b.mp4")

DRY=0; WITH_VIDEOS=0; APK=""; FCM=""; ENVS=()
# Keys --env may set in the server .env (nothing else, so a typo cannot break the site).
ENV_ALLOWED="FEATURE_FEES BREVO_API_KEY OTP_MAIL_FROM OTP_DRIVER"
for a in "$@"; do
  case "$a" in
    --dry-run) DRY=1 ;;
    --videos) WITH_VIDEOS=1 ;;
    --apk=*) APK=${a#--apk=} ;;
    --fcm=*) FCM=${a#--fcm=} ;;
    --env=*)
      kv=${a#--env=}; k=${kv%%=*}; v=${kv#*=}
      case " $ENV_ALLOWED " in *" $k "*) ;; *) echo "--env: $k is not one of: $ENV_ALLOWED" >&2; exit 2 ;; esac
      [[ "$v" =~ ^[A-Za-z0-9_.@-]+$ ]] || { echo "--env: the value of $k has characters this script does not pass on" >&2; exit 2; }
      ENVS+=("$k=$v") ;;
    *) echo "Unknown option: $a" >&2; exit 2 ;;
  esac
done
run() { if [ "$DRY" = 1 ]; then printf '  [dry-run] %s\n' "$*"; else "$@"; fi; }
step() { printf '\n==> %s\n' "$*"; }

step "Checks"
cd "$ROOT"
if [ -n "$(git status --porcelain)" ]; then
  echo "  Note: there are uncommitted changes. Only the committed code (HEAD $(git rev-parse --short HEAD)) is deployed."
fi
echo "  Deploying $(git rev-parse --abbrev-ref HEAD) @ $(git log -1 --format='%h %s')"
if [ "$WITH_VIDEOS" = 1 ]; then
  for v in "${VIDEOS[@]}"; do [ -f "$v" ] || { echo "  Missing video: $v" >&2; exit 1; }; done
fi
if [ -n "$APK" ]; then
  [ -f "$APK" ] || { echo "  Missing APK: $APK" >&2; exit 1; }
  echo "  APK: $APK ($(du -h "$APK" | cut -f1))"
fi
if [ -n "$FCM" ]; then
  grep -q '"private_key"' "$FCM" && grep -q '"project_id"' "$FCM" || { echo "  Not a Firebase service account file: $FCM" >&2; exit 1; }
fi
if [ "$DRY" = 0 ]; then
  ssh -o BatchMode=yes -o ConnectTimeout=15 "$HOST" true || { echo "  Cannot reach $HOST over SSH (key ~/.ssh/redbean_vps)." >&2; exit 1; }
fi

step "Pack the code"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
run git archive --format=tar.gz -o "$TMP/kap-api.tar.gz" HEAD:backend
run git archive --format=tar.gz -o "$TMP/kap-web.tar.gz" HEAD:web

step "Upload"
run scp -q "$TMP/kap-api.tar.gz" "$TMP/kap-web.tar.gz" "$HOST:/tmp/"
if [ "$WITH_VIDEOS" = 1 ]; then
  echo "  Videos (about 1.1 GB, this takes a while)"
  run scp "${VIDEOS[@]}" "$HOST:/tmp/"
fi
if [ -n "$APK" ]; then
  run scp -q "$APK" "$HOST:/tmp/kitchen-auto-pilot.apk"
fi
# Straight to its private place, never through the world-readable /tmp.
if [ -n "$FCM" ]; then
  F=$API/storage/app/private/firebase-service-account.json
  if [ "$DRY" = 1 ]; then echo "  [dry-run] Firebase key -> $F"; else
    ssh "$HOST" "umask 077; cat > $F && { [ \$(id -u) != 0 ] || chown redbean:redbean $F; }" < "$FCM"
  fi
fi
WITH_APK=$([ -n "$APK" ] && echo 1 || echo 0)
# KEY=VALUE lines for the server .env, one per line (values were checked above, so they need no quoting).
ENV_LINES=$(printf "%s\n" "${ENVS[@]+"${ENVS[@]}"}")

step "Server: Laravel, then the website"
REMOTE=$(cat <<EOS
set -euo pipefail
API=$API; WEB=$WEB; WITH_VIDEOS=$WITH_VIDEOS; WITH_APK=$WITH_APK
# Root runs commands for redbean with sudo -u; when we log in as redbean already, run them directly.
if [ "\$(id -u)" = 0 ]; then AS="sudo -u redbean -H bash -lc"; SUDO=""; else AS="bash -lc"; SUDO="sudo"; fi

echo "  backup database"
\$AS "cp \$API/database/database.sqlite \$API/database/database.before-deploy-\$(date +%Y%m%d-%H%M).sqlite"

if [ "\$WITH_VIDEOS" = 1 ]; then
  echo "  move videos into place"
  \$SUDO mv /tmp/kap-class1-a.mp4 /tmp/kap-class1-b.mp4 \$API/storage/app/private/videos/
  \$SUDO chown redbean:redbean \$API/storage/app/private/videos/kap-class1-a.mp4 \$API/storage/app/private/videos/kap-class1-b.mp4
fi

if [ "\$WITH_APK" = 1 ]; then
  echo "  Android app file"
  \$SUDO mkdir -p \$API/storage/app/private/app
  \$SUDO mv /tmp/kitchen-auto-pilot.apk \$API/storage/app/private/app/kitchen-auto-pilot.apk
  \$SUDO chown -R redbean:redbean \$API/storage/app/private/app
fi

if [ -n "$ENV_LINES" ]; then
  echo "  settings in .env (copy kept as .env.bak-before-deploy-env)"
  \$AS "cp \$API/.env \$API/.env.bak-before-deploy-env"
  while IFS= read -r kv; do
    [ -n "\$kv" ] || continue
    k=\${kv%%=*}
    \$AS "grep -v '^\$k=' \$API/.env > \$API/.env.new" </dev/null
    # The value goes in through stdin (printf is built in), so it never shows in the server process list.
    printf '%s\n' "\$kv" | \$AS "cat >> \$API/.env.new && chmod 600 \$API/.env.new && mv \$API/.env.new \$API/.env"
    echo "    \$k set"
  done <<'ENVEOF'
$ENV_LINES
ENVEOF
fi

echo "  Laravel"
\$AS "cd \$API && tar -xzf /tmp/kap-api.tar.gz && composer install --no-dev -o --no-interaction && php8.4 artisan migrate --force"
# Only with --videos: later runs must not bring back a class-1 lesson the team deleted or replaced in Admin.
if [ "\$WITH_VIDEOS" = 1 ]; then
  \$AS "cd \$API && php8.4 artisan db:seed --class=KapLessonsSeeder --force"
fi
\$AS "cd \$API && php8.4 artisan config:cache && php8.4 artisan route:cache"
\$SUDO systemctl reload php8.4-fpm

echo "  daily clean-up of expired sign-ins (cron)"
LINE="* * * * * cd \$API && php8.4 artisan schedule:run >> /dev/null 2>&1"
\$AS "crontab -l 2>/dev/null | grep -qF 'kap-api && php8.4 artisan schedule:run' || (crontab -l 2>/dev/null; echo '\$LINE') | crontab -"

echo "  website"
\$AS "cd \$WEB && tar -xzf /tmp/kap-web.tar.gz && npm ci --no-audit --no-fund && npm run build && pm2 restart kap-web --update-env && pm2 save"
rm -f /tmp/kap-api.tar.gz /tmp/kap-web.tar.gz
EOS
)
if [ "$DRY" = 1 ]; then
  printf '%s\n' "$REMOTE" | sed 's/^/  [dry-run on server] /'
else
  # Run from a file with empty stdin: with "bash -s", composer / npm / sudo could swallow the remaining steps.
  ssh "$HOST" 'f=$(mktemp) && cat > "$f" && { r=0; bash "$f" </dev/null || r=$?; rm -f "$f"; exit $r; }' <<<"$REMOTE"
fi

step "Check the live site"
if [ "$DRY" = 1 ]; then
  echo "  [dry-run] curl $SITE/api/v1/programs (expect durationWeeks 52), $SITE/delete-account (expect 200)"
else
  sleep 5
  curl -s --max-time 30 "$SITE/api/v1/programs" | grep -o '"durationWeeks":[0-9]*' | head -1
  curl -s --max-time 30 "$SITE/api/v1/app/info"; echo
  for p in / /login /app /delete-account /privacy /manifest.webmanifest; do
    printf '  %-16s %s\n' "$p" "$(curl -s -o /dev/null --max-time 30 -w '%{http_code}' "$SITE$p")"
  done
  printf '  %-16s %s (401 = route exists)\n' "DELETE my/account" "$(curl -s -o /dev/null --max-time 30 -X DELETE -H 'Accept: application/json' -w '%{http_code}' "$SITE/api/v1/my/account")"
  printf '  %-16s %s (401 = route exists)\n' "Course requests" "$(curl -s -o /dev/null --max-time 30 -H 'Accept: application/json' -w '%{http_code}' "$SITE/api/v1/admin/course-requests")"
fi
echo
echo "Done."
