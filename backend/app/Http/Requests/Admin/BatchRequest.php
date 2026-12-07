<?php

namespace App\Http\Requests\Admin;

use App\Enums\Role;
use App\Models\Batch;
use App\Models\Program;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/** Create (POST) or edit (PATCH /admin/batches/{id}) a batch. Program and coach come by name, as the web form picks them. */
class BatchRequest extends FormRequest
{
    public function rules(): array
    {
        $req = $this->isMethod('PATCH') ? 'sometimes' : 'required';

        return [
            'name' => [$req, 'string', 'min:3', 'max:80', Rule::unique('batches', 'name')->ignore($this->route('id'))],
            'programTitle' => [$req, 'string', 'max:120'],
            'startDate' => [$req, 'date'],
            'endDate' => [$req, 'date'],
            'seats' => [$req, 'integer', 'min:1', 'max:1000'],
            'coachName' => [$req, 'string', 'max:80'],
            'price' => [$req, 'integer', 'min:0', 'max:10000000'],
            'status' => [$req, Rule::in(['upcoming', 'running', 'completed'])],
        ];
    }

    public function messages(): array
    {
        return ['name.unique' => 'A batch with this name already exists.'];
    }

    public function after(): array
    {
        return [
            function (Validator $v) {
                if ($this->has('programTitle') && ! $this->program()) {
                    $v->errors()->add('programTitle', 'Pick a program from the list.');
                }
                if ($this->has('coachName') && ! $this->coach()) {
                    $v->errors()->add('coachName', 'Pick a coach from the Redbean team.');
                }
                // On an edit that sends only one of the dates, compare with the date already saved.
                $current = $this->route('id') ? Batch::find($this->route('id')) : null;
                $start = $this->has('startDate') ? strtotime((string) $this->input('startDate')) : $current?->start_date?->getTimestamp();
                $end = $this->has('endDate') ? strtotime((string) $this->input('endDate')) : $current?->end_date?->getTimestamp();
                if ($start && $end && $end <= $start) {
                    $v->errors()->add('endDate', 'The end date must be after the start date.');
                }
            },
        ];
    }

    public function program(): ?Program
    {
        return Program::where('title', $this->input('programTitle'))->where('kind', 'program')->first();
    }

    public function coach(): ?User
    {
        return User::where('name', $this->input('coachName'))->whereIn('role', Role::team())->first();
    }
}
