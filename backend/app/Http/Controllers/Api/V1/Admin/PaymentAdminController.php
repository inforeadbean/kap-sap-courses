<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\PaymentRequest;
use App\Models\Payment;
use App\Services\AdminStats;
use App\Services\PaymentLedger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;

/** The payments ledger. Admin and super admin only; deleting is super admin only (see routes). */
class PaymentAdminController extends Controller
{
    public function __construct(private AdminStats $stats, private PaymentLedger $ledger) {}

    /** GET /admin/payments: newest first. */
    public function index(): JsonResponse
    {
        $payments = Payment::with('user', 'enrollment.batch')->orderByDesc('paid_at')->orderByDesc('id')->get();

        return response()->json(['data' => $payments->map(fn (Payment $p) => $this->stats->paymentRow($p))->all()]);
    }

    /** POST /admin/payments: a payment the team received outside Razorpay. */
    public function store(PaymentRequest $request): JsonResponse
    {
        $d = $request->validated();
        $enrollment = $request->enrollment();
        $payment = new Payment([
            'user_id' => $enrollment->user_id,
            'enrollment_id' => $enrollment->id,
            'amount' => $d['amount'],
            'gst' => $this->ledger->gst($d['amount']),
            'method' => $d['method'],
            'status' => $d['status'],
            'paid_at' => Carbon::parse($d['paidAt']),
            'recorded_by' => $request->user()->id,
        ]);
        $this->ledger->sync($payment);

        return response()->json(['data' => $this->stats->paymentRow($payment->load('user', 'enrollment.batch'))], 201);
    }

    /** PATCH /admin/payments/{id}. Changing the status to refunded or failed opens the instalment again. */
    public function update(PaymentRequest $request, int $id): JsonResponse
    {
        $payment = Payment::with('user', 'enrollment.batch')->findOrFail($id);
        $d = $request->validated();

        if (array_key_exists('studentName', $d) || array_key_exists('batchName', $d)) {
            $enrollment = $request->enrollment($payment);
            if ($enrollment->id !== $payment->enrollment_id) {
                // Moving the payment to another student: undo it on the old fee plan first.
                $this->ledger->release($payment);
                $payment->installment_id = null;
                $payment->user_id = $enrollment->user_id;
                $payment->enrollment_id = $enrollment->id;
            }
        }
        if (array_key_exists('amount', $d)) {
            $payment->amount = $d['amount'];
            $payment->gst = $this->ledger->gst($d['amount']);
        }
        foreach (['method', 'status'] as $k) {
            if (array_key_exists($k, $d)) {
                $payment->{$k} = $d[$k];
            }
        }
        if (array_key_exists('paidAt', $d)) {
            $payment->paid_at = Carbon::parse($d['paidAt']);
        }
        $this->ledger->sync($payment);

        return response()->json(['data' => $this->stats->paymentRow($payment->fresh(['user', 'enrollment.batch']))]);
    }

    /** DELETE /admin/payments/{id} */
    public function destroy(int $id): Response
    {
        $payment = Payment::findOrFail($id);
        $this->ledger->release($payment);
        $payment->delete();

        return response()->noContent();
    }
}
