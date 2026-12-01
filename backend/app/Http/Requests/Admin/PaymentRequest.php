<?php

namespace App\Http\Requests\Admin;

use App\Enums\Role;
use App\Models\Batch;
use App\Models\Enrollment;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Record (POST) or edit (PATCH /admin/payments/{id}) a payment by hand, e.g. a UPI transfer or cheque.
 * The student and batch come by name, as the web form picks them. GST is always worked out here (18%).
 */
class PaymentRequest extends FormRequest
{
    public function rules(): array
    {
        $req = $this->isMethod('PATCH') ? 'sometimes' : 'required';

        return [
            'studentName' => [$req, 'string', 'max:80'],
            'batchName' => [$req, 'string', 'max:80'],
            'amount' => [$req, 'integer', 'min:1', 'max:10000000'],
            'method' => [$req, Rule::in(Payment::METHODS)],
            'status' => [$req, Rule::in(Payment::STATUSES)],
            'paidAt' => [$req, 'date'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $v) {
                if (($this->has('studentName') || $this->has('batchName')) && ! $this->enrollment()) {
                    $v->errors()->add('studentName', 'This student is not in that batch.');
                }
            },
        ];
    }

    /** The enrollment of the named student in the named batch (falls back to the payment's current ones on edit). */
    public function enrollment(?Payment $current = null): ?Enrollment
    {
        $studentName = $this->input('studentName', $current?->user?->name);
        $batchName = $this->input('batchName', $current?->enrollment?->batch?->name);
        $batch = Batch::where('name', $batchName)->first();
        if (! $batch || ! $studentName) {
            return null;
        }
        $userIds = User::where('name', $studentName)->where('role', Role::Student)->pluck('id');

        return Enrollment::where('batch_id', $batch->id)->whereIn('user_id', $userIds)->with('batch', 'user')->first();
    }
}
