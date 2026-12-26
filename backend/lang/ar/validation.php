<?php

// The rules this app uses. Anything missing falls back to English.
return [
    'after' => 'يجب أن يكون :attribute تاريخًا بعد :date.',
    'before' => 'يجب أن يكون :attribute تاريخًا قبل :date.',
    'between' => [
        'numeric' => 'يجب أن تكون قيمة :attribute بين :min و :max.',
    ],
    'boolean' => 'قيمة :attribute غير صالحة.',
    'current_password' => 'كلمة المرور الحالية غير صحيحة.',
    'date_format' => 'أدخل تاريخًا صحيحًا في :attribute.',
    'email' => 'أدخل بريدًا إلكترونيًا صحيحًا.',
    'in' => 'قيمة :attribute غير صالحة.',
    'integer' => 'يجب أن تكون قيمة :attribute عددًا صحيحًا.',
    'max' => [
        'numeric' => 'يجب ألا تزيد قيمة :attribute عن :max.',
        'string' => 'يجب ألا يزيد طول :attribute عن :max حرفًا.',
    ],
    'min' => [
        'numeric' => 'يجب ألا تقل قيمة :attribute عن :min.',
        'string' => 'يجب ألا يقل طول :attribute عن :min أحرف.',
    ],
    'required' => 'حقل :attribute مطلوب.',
    'string' => 'قيمة :attribute غير صالحة.',
    'unique' => 'قيمة :attribute مستخدمة من قبل.',

    'fits_bcrypt' => ':attribute طويلة جدًا.',
    'amount' => 'يجب أن يكون :attribute رقمًا لا يقل عن صفر.',
    'amount_above_zero' => 'يجب أن يكون :attribute رقمًا أكبر من صفر.',
    'amount_decimals' => 'يجب ألا يزيد :attribute عن منزلتين عشريتين.',
    'amount_whole' => 'يجب أن يكون :attribute عددًا صحيحًا من الليرات.',

    'attributes' => [
        'name' => 'الاسم',
        'phone' => 'الهاتف',
        'email' => 'البريد الإلكتروني',
        'password' => 'كلمة المرور',
        'current_password' => 'كلمة المرور الحالية',
        'new_password' => 'كلمة المرور الجديدة',
        'birth_date' => 'تاريخ الميلاد',
        'notes' => 'الملاحظات',
        'price' => 'السعر',
        'amount' => 'المبلغ',
        'currency' => 'العملة',
        'exchange_rate' => 'سعر الصرف',
        'duration_count' => 'المدة',
        'duration_unit' => 'المدة',
        'method' => 'طريقة الدفع',
        'starts_on' => 'أول يوم',
        'plan_id' => 'الباقة',
        'paid_on' => 'التاريخ',
        'date' => 'التاريخ',
        'from' => 'تاريخ البداية',
        'to' => 'تاريخ النهاية',
    ],
];
