<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class PasswordLoginRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return ['username' => ['required', 'string', 'max:120'], 'password' => ['required', 'string', 'max:200'], 'device_name' => ['nullable', 'string', 'max:60']];
    }
}
