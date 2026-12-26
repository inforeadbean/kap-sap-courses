<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Razorpay Orders and Payments over its REST API (no SDK). Off until RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET
 * are set; test keys (rzp_test_…) take test payments only. The browser opens Razorpay Checkout with the order id;
 * we trust a payment only after checking its signature and reading it back from Razorpay.
 */
class Razorpay
{
    private const API = 'https://api.razorpay.com/v1';

    public function enabled(): bool
    {
        return filled(config('services.razorpay.key_id')) && filled(config('services.razorpay.key_secret'));
    }

    public function keyId(): string
    {
        return (string) config('services.razorpay.key_id');
    }

    public function testMode(): bool
    {
        return str_starts_with($this->keyId(), 'rzp_test_');
    }

    /** @param array<string, string> $notes @return array<string, mixed> */
    public function createOrder(int $paise, string $receipt, array $notes = []): array
    {
        return $this->send('post', '/orders', ['amount' => $paise, 'currency' => 'INR', 'receipt' => $receipt, 'notes' => $notes]);
    }

    /** @return array<string, mixed> */
    public function payment(string $id): array
    {
        return $this->send('get', '/payments/'.rawurlencode($id));
    }

    /** @return array<string, mixed> An authorised payment, captured now (accounts without auto-capture). */
    public function capture(string $id, int $paise): array
    {
        return $this->send('post', '/payments/'.rawurlencode($id).'/capture', ['amount' => $paise, 'currency' => 'INR']);
    }

    /** The signature Checkout hands the browser after a successful payment. */
    public function validCheckoutSignature(string $orderId, string $paymentId, string $signature): bool
    {
        $expected = hash_hmac('sha256', $orderId.'|'.$paymentId, (string) config('services.razorpay.key_secret'));

        return hash_equals($expected, $signature);
    }

    /** X-Razorpay-Signature on a webhook call, made with the webhook secret set in the Razorpay dashboard. */
    public function validWebhookSignature(string $body, string $signature): bool
    {
        $secret = (string) config('services.razorpay.webhook_secret');

        return $secret !== '' && $signature !== '' && hash_equals(hash_hmac('sha256', $body, $secret), $signature);
    }

    /** @param array<string, mixed> $body @return array<string, mixed> */
    private function send(string $method, string $path, array $body = []): array
    {
        $res = Http::withBasicAuth($this->keyId(), (string) config('services.razorpay.key_secret'))
            ->acceptJson()->timeout(20)
            ->{$method}(self::API.$path, $body);
        if (! $res->successful()) {
            throw new RuntimeException((string) ($res->json('error.description') ?? 'Razorpay did not answer ('.$res->status().').'));
        }

        return $res->json();
    }
}
