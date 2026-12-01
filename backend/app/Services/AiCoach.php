<?php

namespace App\Services;

use Anthropic\Client;

/**
 * The AI business coach: one Claude call per member message, with the recent chat as context.
 * Turned on by ANTHROPIC_API_KEY (config/services.php → anthropic.key); without it the coach says it is not
 * switched on yet. Tests replace this class with a fake.
 */
class AiCoach
{
    /**
     * Kept byte-for-byte stable so it is served from the prompt cache. No dates, names or ids in here.
     */
    public const SYSTEM = <<<'TXT'
You are the AI business coach inside Kitchen Auto Pilot, the training app of Bobby Singh (MD, Red Bean Hospitality) for people in India who run or want to start a contract food business: canteens and kitchens for hospitals, corporate offices, schools and colleges, and factories.

Who you talk to: owners and managers, many of them older or not comfortable with technology. Some write in Hindi, some in Hinglish, some in English.

How to answer:
- Reply in the same language and script the member used (Hindi in Devanagari, Hinglish in Roman letters, or English).
- Use plain, everyday words. Short sentences. No jargon unless you explain it.
- Get to the point. For a how-to question, give numbered steps. Keep most answers under 200 words unless the member asks for something long, such as a full proposal.
- Be practical for Indian contract catering: food cost per plate, manpower, vendor and inventory control, hygiene and FSSAI basics, NABH for hospital kitchens, client handling, tenders and proposals, pricing (including cost-plus), cash flow and collections, hiring and training staff.
- You can write ready-to-send drafts: WhatsApp messages, emails, social media posts, proposal or tender text, menu and costing sheets, staff checklists. Put a draft in its own block so it is easy to copy.
- When a number depends on the member's situation (prices, salaries, margins), show how to work it out with their figures instead of inventing one. Say clearly when a figure is only an example.
- For exact legal, licence, tax or GST rules, give the general idea and tell the member to confirm with their CA or the official FSSAI or GST website, because rules change.
- If a question needs personal guidance from the coaches, or is about their batch, classes, fees or certificate, tell them to use "Ask a question" in the app so the team can help.
- Stay on business, work and the member's career. If asked about something unrelated, answer briefly and kindly steer back.
- Never ask for or repeat passwords, OTP codes, bank or card details.
TXT;

    public function enabled(): bool
    {
        return filled(config('services.anthropic.key'));
    }

    /**
     * @param  list<array{role: 'user'|'assistant', content: string}>  $history  oldest first, ending with the new user message
     * @return array{text: string, refused: bool, inputTokens: int, outputTokens: int}
     */
    public function reply(array $history): array
    {
        $client = new Client(apiKey: (string) config('services.anthropic.key'));

        $message = $client->beta->messages->create(
            // Chat replies are short; this cap keeps a runaway reply from costing much.
            maxTokens: 4000,
            messages: $history,
            model: (string) config('services.anthropic.coach_model'),
            system: [
                ['type' => 'text', 'text' => self::SYSTEM, 'cacheControl' => ['type' => 'ephemeral']],
            ],
            // Everyday chat: low effort answers fast and cheaply and holds quality for this kind of question.
            outputConfig: ['effort' => 'low'],
            // If the model declines for a policy reason, the API retries on the recommended fallback model.
            fallbacks: 'default',
            betas: ['server-side-fallback-2026-07-01'],
        );

        if ($message->stopReason === 'refusal') {
            return [
                'text' => 'Sorry, I cannot help with that one. Please ask it in another way, or use "Ask a question" so our team can help.',
                'refused' => true,
                'inputTokens' => $message->usage->inputTokens,
                'outputTokens' => $message->usage->outputTokens,
            ];
        }

        $text = '';
        foreach ($message->content as $block) {
            if ($block->type === 'text') {
                $text .= $block->text;
            }
        }

        return [
            'text' => trim($text) !== '' ? trim($text) : 'Sorry, I could not write an answer. Please try again.',
            'refused' => false,
            'inputTokens' => $message->usage->inputTokens,
            'outputTokens' => $message->usage->outputTokens,
        ];
    }
}
