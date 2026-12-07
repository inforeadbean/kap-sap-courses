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
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('username'))) {
            $this->merge(['username' => mb_strtolower(trim($this->input('username')))]);
        }
        // Emails are stored lower-case, so check uniqueness on the lower-case form too ("Ravi@x.com" = "ravi@x.com").
        if (is_string($this->input('email'))) {
            $this->merge(['email' => mb_strtolower(trim($this->input('email')))]);
        }
    }

    public function rules(): array
    {
        $req = $this->isMethod('PATCH') ? 'sometimes' : 'required';
        $id = $this->route('id');

        return [
            'name' => [$req, 'string', 'min:2', 'max:80'],
            'email' => [$req, 'email', 'max:120', Rule::unique('users', 'email')->ignore($id)],
            'phone' => [$req, 'string'],
            // Optional: with both set, the student can also sign in with a username and password.
            'username' => ['nullable', 'string', 'min:3', 'max:40', 'regex:/^[A-Za-z][A-Za-z0-9._-]*$/', Rule::unique('users', 'username')->ignore($id)],
            'password' => ['nullable', 'string', 'min:6', 'max:100'],
            'batchName' => [$req, 'string', Rule::exists('batches', 'name')],
            'status' => [$req, Rule::in(['pending', 'active', 'completed', 'cancelled'])],
            'total' => [$req, 'integer', 'min:0', 'max:10000000'],
        ];
    }

    public function messages(): array
    {
        return [
            'username.unique' => 'This username is taken. Try another.',
            'username.regex' => 'Use letters, numbers, dot, dash or underscore, starting with a letter.',
            'password.min' => 'The password needs at least 6 characters.',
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
