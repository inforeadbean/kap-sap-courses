<?php

namespace App\Http\Requests\Admin;

use App\Enums\Role;
use App\Models\Lead;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Create (POST) or edit (PATCH) a lead from the admin console. Keys are camelCase like the web sends them.
 * PATCH may carry only some fields (the status dropdown sends just { status }).
 */
class LeadRequest extends FormRequest
{
    public function rules(): array
    {
        $req = $this->isMethod('PATCH') ? 'sometimes' : 'required';

        return [
            'name' => [$req, 'string', 'min:2', 'max:80'],
            'email' => [$req, 'email', 'max:120'],
            'phone' => [$req, 'string', 'regex:/^\+?[\d\s\-]{10,16}$/'],
            'city' => ['sometimes', 'nullable', 'string', 'max:60'],
            'businessGoals' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'source' => [$req, 'string', 'min:2', 'max:40'],
            'status' => [$req, Rule::in(Lead::STATUSES)],
            'assignedTo' => ['sometimes', 'nullable', 'string', 'max:80'],
        ];
    }

    public function messages(): array
    {
        return ['phone.regex' => 'Enter a valid phone number (10 digits).'];
    }

    public function after(): array
    {
        return [
            function (Validator $v) {
                $name = $this->input('assignedTo');
                if ($name && ! $this->assignee()) {
                    $v->errors()->add('assignedTo', 'Pick someone from the Redbean team.');
                }
            },
        ];
    }

    /** The team member named in assignedTo, if any. */
    public function assignee(): ?User
    {
        $name = trim((string) $this->input('assignedTo'));

        return $name === '' ? null : User::where('name', $name)->whereIn('role', Role::team())->first();
    }

    /** Validated input as lead columns. */
    public function columns(): array
    {
        $d = $this->validated();
        $map = [
            'name' => 'name', 'email' => 'email', 'city' => 'city', 'businessGoals' => 'business_goals',
            'source' => 'source', 'status' => 'status',
        ];
        $out = [];
        foreach ($map as $in => $col) {
            if (array_key_exists($in, $d)) {
                $out[$col] = $d[$in];
            }
        }
        if (array_key_exists('phone', $d)) {
            $out['phone'] = preg_replace('/[\s\-]/', '', $d['phone']);
        }
        if (array_key_exists('email', $out)) {
            $out['email'] = mb_strtolower($out['email']);
        }
        if (array_key_exists('assignedTo', $d)) {
            $out['assigned_to'] = $this->assignee()?->id;
        }

        return $out;
    }
}
