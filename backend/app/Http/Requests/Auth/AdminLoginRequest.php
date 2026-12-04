<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class AdminLoginRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        // `email` holds the email or the username of a team member.
        return ['email' => ['required', 'string', 'max:120'], 'password' => ['required', 'string', 'max:200'], 'device_name' => ['nullable', 'string', 'max:60']];
    }
}
