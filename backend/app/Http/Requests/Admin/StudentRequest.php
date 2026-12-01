<?php

namespace App\Http\Requests\Admin;

use App\Models\Batch;
use App\Services\Otp\Identifier;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Add (POST) or edit (PATCH /admin/students/{id}) a student: their account, the batch they are in
 * (by name, as the web form picks it), enrollment status and agreed fee.
 */
class StudentRequest extends FormRequest
{
    public function rules(): array
    {
        $req = $this->isMethod('PATCH') ? 'sometimes' : 'required';
        $id = $this->route('id');

        return [
            'name' => [$req, 'string', 'min:2', 'max:80'],
            'email' => [$req, 'email', 'max:120', Rule::unique('users', 'email')->ignore($id)],
            'phone' => [$req, 'string'],
            'batchName' => [$req, 'string', Rule::exists('batches', 'name')],
            'status' => [$req, Rule::in(['pending', 'active', 'completed', 'cancelled'])],
            'total' => [$req, 'integer', 'min:0', 'max:10000000'],
        ];
    }

    public function messages(): array
    {
        return [
            'email.unique' => 'Another account already uses this email.',
            'batchName.exists' => 'Pick a batch from the list.',
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $v) {
                if (! $this->has('phone')) {
                    return;
                }
                $phone = $this->phone();
                if (! $phone) {
                    $v->errors()->add('phone', 'Enter a valid Indian mobile number (10 digits).');

                    return;
                }
                $taken = \App\Models\User::where('phone', $phone)->when($this->route('id'), fn ($q, $id) => $q->where('id', '!=', $id))->exists();
                if ($taken) {
                    $v->errors()->add('phone', 'Another account already uses this number.');
                }
            },
        ];
    }

    /** The phone in E.164 (+91…), or null when it is not a valid Indian mobile. */
    public function phone(): ?string
    {
        $id = Identifier::parse((string) $this->input('phone'));

        return $id?->isPhone() ? $id->value : null;
    }

    public function batch(): ?Batch
    {
        return $this->has('batchName') ? Batch::where('name', $this->input('batchName'))->first() : null;
    }
}
