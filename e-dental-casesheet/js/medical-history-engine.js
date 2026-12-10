/**
 * Interactive Medical History, Disease-Linked Medications & Oral Surgery Clinical Notes Engine
 * Supports multi-disease selection (checkbox dropdown), per-disease medications, and clickable
 * evidence-based Oral Surgery clinical interaction notes (modal reader).
 */
(function () {
  'use strict';

  const CONDITIONS = [
    {
      id: 'diabetes',
      nameAr: 'داء السكري',
      nameEn: 'Diabetes Mellitus',
      category: 'Endocrine',
      risk: 'high',
      statuses: [
        'Controlled (مسيطر عليه — HbA1c < 7%)',
        'Uncontrolled / High Sugar (غير مسيطر عليه — RBS > 200 mg/dL)',
        'Type 1 — Insulin Dependent (النوع الأول — معتمد على الإنسولين)',
        'Type 2 — Oral Hypoglycemics (النوع الثاني — حبوب خافضة للسكر)',
        'Gestational Diabetes (سكري الحمل)'
      ],
      medications: [
        'Metformin (Glucophage)',
        'Insulin (Rapid / Basal / Mixed)',
        'Glibenclamide / Glimepiride (Amaryl)',
        'Sitagliptin / Vildagliptin (DPP-4i)',
        'Empagliflozin / Dapagliflozin (SGLT2i)',
        'Diet Controlled Only (حمية غذائية فقط)'
      ],
      note: {
        summary: 'يؤثر السكري مباشرةً على التئام الجروح ومقاومة العدوى، كما يُعرّض المريض لهبوط سكر الدم الحاد (Hypoglycemia) أثناء القلع.',
        risks: [
          'تأخر التئام الجرح (Delayed Healing) وزيادة احتمالية الالتهاب السنخي والعدوى البكتيرية بعد القلع.',
          'خطر هبوط سكر الدم المفاجئ (Hypoglycemia) على كرسي الأسنان خاصة لدى مستخدمي الإنسولين أو السلفونيل يوريا إذا لم يتناول المريض وجبته.',
          'ارتفاع خطر النزف أو العدوى الفطرية والالتهابات الحادة في الحالات غير المسيطر عليها.'
        ],
        preOp: [
          'قياس السكر العشوائي (RBS) قبل القلع: الآمن للقلع الروتيني عادةً بين 70 – 200 mg/dL (و HbA1c أقل من 7–8%).',
          'إذا كان السكر غير مسيطر عليه (> 250–300 mg/dL أو وجود كيتونات) يُؤجّل القلع الاختياري ويُحال للطبيب الباطني.',
          'جدولة الموعد صباحاً بعد أن يتناول المريض فطوره وجرعته الدوائية المعتادة.'
        ],
        anesthesia: 'يفضّل استخدام التخدير الموضعي مع أدرينالين بتركيز منخفض (1:100,000) بجرعات محسوبة في المريض المسيطر عليه؛ وتجنب الجرعات العالية من الأدرينالين في غير المسيطر عليه لأنها ترفع سكر الدم.',
        drugs: [
          'توفير مصدر سكر سريع (عصير محلى أو جلوكوز) بجانب كرسي الأسنان للطوارئ.',
          'المضاد الحيوي الوقائي/العلاجي يُصرف عند وجود عدوى حادة أو في السكري غير المسيطر عليه تماماً (مثل Amoxicillin أو Clindamycin عند التحسس).',
          'الحذر مع الستيرويدات (تُرفع السكر) ومع الأسبرين/NSAIDs بجرعات عالية مع بعض خافضات السكر الفموية.'
        ],
        postOp: 'عناية فائقة بالنظافة الفموية، تعليمات واضحة للأكل الطري لمنع هبوط السكر بعد القلع، ومتابعة الجرح خلال 48–72 ساعة.'
      }
    },
    {
      id: 'hypertension',
      nameAr: 'ارتفاع ضغط الدم',
      nameEn: 'Hypertension',
      category: 'Cardiovascular',
      risk: 'high',
      statuses: [
        'Controlled on Medication (مسيطر عليه بالدواء — أقل من 140/90)',
        'Stage 1–2 Elevated (مرتفع متوسط — 140/90 إلى 179/109)',
        'Uncontrolled / Hypertensive Crisis (مرتفع جداً ≥ 180/110 — يُؤجّل القلع)',
        'Borderline / White-Coat (مرتفع مؤقتاً بسبب التوتر)'
      ],
      medications: [
        'Amlodipine (Calcium Channel Blocker)',
        'Losartan / Valsartan (ARBs)',
        'Lisinopril / Captopril / Enalapril (ACEi)',
        'Bisoprolol / Atenolol / Propranolol (Beta-Blockers)',
        'Hydrochlorothiazide / Furosemide (Diuretics)',
        'Irregular / Not Taking Meds (غير منتظم على العلاج)'
      ],
      note: {
        summary: 'ارتفاع الضغط غير المسيطر عليه مع التوتر والأدرينالين قد يؤدي إلى نزف شديد ما بعد القلع أو أزمة قلبية/سكتة دماغية على كرسي الأسنان.',
        risks: [
          'نزف مطوّل بعد القلع نتيجة ارتفاع الضغط الوعائي.',
          'خطر حدوث أزمة ارتفاع ضغط حادة (Hypertensive Crisis) أو ذبحة صدرية بسبب الألم والتوتر.',
          'هبوط ضغط انتصابي (Orthostatic Hypotension) عند النهوض السريع من الكرسي بسبب أدوية الضغط.'
        ],
        preOp: [
          'قياس ضغط الدم قبل البدء: إذا كان ≥ 180/110 mmHg يُمنع القلع الاختياري فوراً ويُحال للطبيب الباطني.',
          'التأكد من أخذ المريض دواء الضغط في موعده صباحاً وتقليل التوتر (Stress Reduction Protocol).'
        ],
        anesthesia: 'الحد الأقصى للأدرينالين هو 0.04 mg (أي لا يزيد عن 2 كاربول Lidocaine 2% مع 1:100,000 Epinephrine) مع السحب قبل الحقن (Aspiration)؛ وتجنب الأدرينالين مع Beta-Blockers غير الانتقائية (مثل Propranolol) واستخدام Plain Mepivacaine 3% عند الحاجة.',
        drugs: [
          'تجنب الإكثار من NSAIDs (مثل Ibuprofen / Diclofenac) لأكثر من 3–4 أيام لأنها ترفع الضغط وتُضعف فعالية ACEi/ARBs/Beta-Blockers؛ يُفضّل Paracetamol.',
          'ملاحظة تضخم اللثة الدوائي لدى مستخدمي Amlodipine/Nifedipine.'
        ],
        postOp: 'رفع الكرسي تدريجياً قبل وقوف المريض، التأكد من توقف النزف تماماً (Pressure Pack / Surgicel) قبل المغادرة.'
      }
    },
    {
      id: 'bleeding',
      nameAr: 'اضطرابات النزف / مميعات الدم',
      nameEn: 'Bleeding Disorders & Anticoagulants',
      category: 'Hematologic',
      risk: 'critical',
      statuses: [
        'On Antiplatelet Therapy (يتناول مميع صفائح — أسبرين / بلافيكس)',
        'On Anticoagulant Therapy (يتناول مضاد تخثر — وارفارين / DOACs)',
        'Hemophilia A / B (نزف وراثي — هيموفيليا)',
        'von Willebrand Disease / Thrombocytopenia (نقص صفائح أو فون فيليبراند)',
        'History of Prolonged Post-Extraction Bleeding (نزف مطوّل سابق)'
      ],
      medications: [
        'Aspirin 75–100 mg (Low Dose)',
        'Clopidogrel (Plavix)',
        'Dual Antiplatelet (Aspirin + Plavix)',
        'Warfarin (Coumadin)',
        'Apixaban / Rivaroxaban / Dabigatran (DOACs)',
        'Heparin / Enoxaparin (Clexane)',
        'Factor VIII / IX Replacement'
      ],
      note: {
        summary: 'القلع الجراحي قد يسبب نزفاً خطيراً ومستمراً ما لم تُفحص عوامل التخثر وتُطبق وسائل الإرقاء الموضعي بدقة، مع عدم إيقاف المميعات عشوائياً دون استشارة طبيب القلب.',
        risks: [
          'نزف حاد ومستمر (Post-Extraction Hemorrhage) وتكوّن ورم دموي (Hematoma) في قاع الفم قد يهدد مجرى التنفس عند حقن الإحصار العصبي.',
          'خطر الجلطة القاتلة إذا أوقف المريض Aspirin أو Warfarin أو Plavix من تلقاء نفسه بدون موافقة طبيبه.'
        ],
        preOp: [
          'لمستخدمي Warfarin: فحص INR قبل القلع بـ 24–72 ساعة — القلع البسيط آمن عادةً إذا كان INR ≤ 3.0 – 3.5 مع إرقاء موضعي ممتاز.',
          'لمرضى الصفائح أو الهيموفيليا: فحص CBC (Platelets > 50,000) و PT/PTT واستشارة طبيب أمراض الدم لتعويض العامل الناقص.',
          'لا يُوقف الأسبرين (75–100mg) للقلع البسيط؛ يُكتفى بوسائل الإرقاء الموضعي.'
        ],
        anesthesia: 'يُفضّل التخدير بالارتشاح الموضعي (Infiltration) أو Intraligamentary؛ وتجنب Inferior Alveolar Nerve Block في حالات النزف الشديد (الهيموفيليا غير المعوضة أو INR مرتفع جداً) لتفادي النزف العميق.',
        drugs: [
          'يُمنع تماماً صرف Aspirin أو NSAIDs (Ibuprofen / Diclofenac / Naproxen) لأنها تزيد النزف وتتداخل مع Warfarin؛ يُصرف Paracetamol فقط.',
          'تجنب Metronidazole و Erythromycin/Clarithromycin مع Warfarin لأنها ترفع الـ INR بشدة.',
          'تجهيز Tranexamic Acid 4.8% للمضمضة أو بلل الشاش.'
        ],
        postOp: 'إرقاء موضعي إلزامي: Gelfoam أو Surgicel داخل السنخ، خياطة الجرح (Figure-of-8 Suture)، عضّ على شاش مبلل بحمض الترانيكساميك لمدة 30–45 دقيقة، وعدم مغادرة المريض قبل التأكد من توقف النزف.'
      }
    },
    {
      id: 'cardiac',
      nameAr: 'أمراض القلب والشرايين والصمامات',
      nameEn: 'Cardiac / IHD / Valvular Disease',
      category: 'Cardiovascular',
      risk: 'critical',
      statuses: [
        'Stable Angina / Controlled IHD (ذبحة صدرية مستقرة)',
        'Recent MI or Stent (< 6 Months — جلطة أو شبكة حديثة — يُؤجّل القلع)',
        'Prosthetic Heart Valve / Past Infective Endocarditis (صمام صناعي — يحتاج وقاية)',
        'Heart Failure / Arrhythmia / Pacemaker (قصور قلب أو منظم ضربات)'
      ],
      medications: [
        'Nitroglycerin (Angised / Spray)',
        'Aspirin / Clopidogrel (Plavix)',
        'Atorvastatin / Rosuvastatin (Statins)',
        'Bisoprolol / Carvedilol (Beta-Blockers)',
        'Digoxin / Amiodarone',
        'Warfarin / DOACs'
      ],
      note: {
        summary: 'تتطلب حالات القلب بروتوكول تقليل التوتر، تقييد الأدرينالين، وتحديد الحاجة للمضاد الحيوي الوقائي (IE Prophylaxis) قبل أي إجراء دموي.',
        risks: [
          'حدوث ذبحة صدرية (Angina) أو احتشاء عضلة القلب أثناء القلع بسبب الألم والتوتر.',
          'التهاب شغاف القلب الجرثومي (Infective Endocarditis) لدى أصحاب الصمامات الصناعية أو تاريخ IE سابق.',
          'تداخل أجهزة الكي الكهربائي أو الـ Ultrasonic مع منظم ضربات القلب (Pacemaker).'
        ],
        preOp: [
          'تأجيل القلع الاختياري لمدة 6 أشهر بعد الجلطة القلبية (MI) أو زراعة الشبكة التاجية، والتنسيق مع طبيب القلب.',
          'إحضار بخاخ/حبوب Nitroglycerin الخاصة بالمريض ووضعها بمتناول اليد أثناء الجلسة.',
          'الوقاية من التهاب الشغاف (AHA Guidelines): Amoxicillin 2g فموياً قبل القلع بـ 30–60 دقيقة (أو Clindamycin 600mg / Azithromycin 500mg عند التحسس من البنسلين) للحالات عالية الخطورة فقط (صمام صناعي، IE سابق، عيوب خلقية مزرقة).'
        ],
        anesthesia: 'تخدير عميق بدون ألم مع تحديد الأدرينالين بحد أقصى 0.04 mg (كاربولان كحد أقصى 1:100,000) والحقن البطيء مع Aspiration.',
        drugs: [
          'تجنب Macrolides (Erythromycin/Clarithromycin) مع Digoxin أو Statins أو Amiodarone.',
          'تجنب NSAIDs في قصور القلب أو مع مميعات الدم.'
        ],
        postOp: 'جلسات قصيرة مريحة صباحاً، إرقاء موضعي ممتاز، ومراقبة العلامات الحيوية.'
      }
    },
    {
      id: 'asthma',
      nameAr: 'الربو القصبي / أمراض التنفس',
      nameEn: 'Bronchial Asthma & COPD',
      category: 'Respiratory',
      risk: 'moderate',
      statuses: [
        'Mild Intermittent Controlled (ربو خفيف مسيطر عليه)',
        'Moderate Persistent on Inhalers (ربو متوسط يستخدم بخاخات يومياً)',
        'Severe / Recent Attack or Steroid-Dependent (شديد أو نوبة قريبة)'
      ],
      medications: [
        'Salbutamol / Albuterol Inhaler (Ventolin)',
        'Budesonide / Fluticasone Inhaler (Symbicort / Seretide)',
        'Montelukast (Singulair)',
        'Theophylline',
        'Oral Prednisolone (Steroids)'
      ],
      note: {
        summary: 'التوتر أو بعض الأدوية (مثل الأسبرين والـ NSAIDs والسلفايت في البنج) قد تُطلق نوبة ربو حادة (Bronchospasm) على كرسي الأسنان.',
        risks: [
          'نوبة ضيق تنفس وصفير حادة أثناء القلع بسبب التوتر أو استنشاق غبار/سوائل.',
          'تحفيز نوبة ربو دوائية (Aspirin-Exacerbated Respiratory Disease) عند وصف NSAIDs أو أسبرين.'
        ],
        preOp: [
          'التأكد من إحضار المريض بخاخ الطوارئ (Ventolin / Salbutamol) ووضعه على الطاولة قبل البدء.',
          'تأجيل القلع إذا كان المريض يعاني من صفير أو نوبة نشطة حالياً.'
        ],
        anesthesia: 'يفضّل استخدام تخدير خالٍ من المواد الحافظة (Sulfite-free / Plain Mepivacaine 3%) لدى مرضى الربو الشديد أو المتحسسين من السلفايت الموجود مع الأدرينالين.',
        drugs: [
          'تجنب Aspirin و NSAIDs (Ibuprofen / Diclofenac) واستخدم Paracetamol كخيار أول آمن.',
          'تجنب Erythromycin/Clarithromycin إذا كان المريض يتناول Theophylline (خطر سمية).',
          'تجنب المهدئات المثبطة للتنفس.'
        ],
        postOp: 'إبقاء المريض بوضعية نصف جالسة (Semi-upright) مع شفط جيد للسوائل لمنع استثارة القصبات.'
      }
    },
    {
      id: 'renal',
      nameAr: 'أمراض الكلى والغسيل الكلوي',
      nameEn: 'Renal Disease / Hemodialysis',
      category: 'Renal',
      risk: 'high',
      statuses: [
        'Mild–Moderate CKD (قصور كلوي مزمن خفيف–متوسط)',
        'End-Stage Renal Disease on Hemodialysis (غسيل كلوي منتظم)',
        'Renal Transplant Patient (زراعة كلية — يتناول مثبطات مناعة)'
      ],
      medications: [
        'Hemodialysis with Heparin (غسيل كلوي + هيبارين)',
        'Antihypertensives (أدوية ضغط)',
        'Erythropoietin / Iron',
        'Tacrolimus / Cyclosporine / Prednisolone (مثبطات مناعة)',
        'Vitamin D / Phosphate Binders'
      ],
      note: {
        summary: 'مرضى الكلى عرضة للنزف بسبب خلل الصفائح والهيبارين أثناء الغسيل، كما يجب تعديل أو منع الأدوية السامة للكلية.',
        risks: [
          'نزف شديد إذا تم القلع في نفس يوم الغسيل الكلوي (بسبب الهيبارين المستخدم بالجلسة).',
          'تراكم وسمية الأدوية المطروحة كلوياً (خاصة NSAIDs وبعض المضادات).',
          'ارتفاع ضغط الدم وفقر الدم الكلوي وزيادة خطر العدوى (خاصة في زراعة الكلى).'
        ],
        preOp: [
          'أفضل وقت للقلع هو في **اليوم التالي لجلسة الغسيل الكلوي** (بعد زوال مفعول الهيبارين وتنقية الدم).',
          'ممنوع تماماً قياس الضغط أو الحقن في الذراع التي تحتوي على وصلة الغسيل (AV Fistula).',
          'فحص ضغط الدم و CBC/Bleeding Profile واستشارة طبيب الكلى.'
        ],
        anesthesia: 'Lidocaine 2% آمن لأنه يُستقلب بالكبد؛ مع مراقبة جرعة الأدرينالين بسبب ارتفاع الضغط المرافق.',
        drugs: [
          'يُمنع تماماً صرف NSAIDs (Ibuprofen / Diclofenac / Naproxen) لأنها سامة للكلية (Nephrotoxic) — استخدم Paracetamol بجرعة مخفضة.',
          'تجنب Tetracycline و Aminoglycosides؛ وتعديل جرعة Amoxicillin / Clindamycin حسب كفاءة الكلى (GFR).'
        ],
        postOp: 'إرقاء موضعي دقيق جداً (Gelfoam + خياطة) ومراقبة التئام الجرح.'
      }
    },
    {
      id: 'liver',
      nameAr: 'أمراض الكبد والتهاب الكبد الفيروسي',
      nameEn: 'Liver Disease / Hepatitis / Cirrhosis',
      category: 'Hepatic',
      risk: 'high',
      statuses: [
        'Hepatitis B / C Carrier (حامل لفيروس الكبد B أو C)',
        'Chronic Hepatitis / Mild Impairment (التهاب كبد مزمن)',
        'Liver Cirrhosis / Advanced Failure (تليف كبدي متقدم — خطر نزف)'
      ],
      medications: [
        'Entecavir / Tenofovir (Antivirals)',
        'Lactulose / Rifaximin',
        'Spironolactone / Furosemide',
        'Propranolol',
        'No Current Meds (بدون علاج حالي)'
      ],
      note: {
        summary: 'يؤثر تليف الكبد على تصنيع عوامل التخثر وعلى استقلاب البنج الموضعي والمسكنات، كما يتطلب التهاب الكبد الفيروسي أقصى إجراءات مكافحة العدوى.',
        risks: [
          'نزف شديد بسبب نقص عوامل التخثر المصنعة في الكبد (ارتفاع PT/INR) ونقص الصفائح.',
          'سمية دوائية من التخدير الموضعي (Amides) والمسكنات (خاصة Paracetamol بجرعات عالية).'
        ],
        preOp: [
          'تطبيق إجراءات مكافحة العدوى الصارمة (Universal Precautions — قفازات مزدوجة، واقي عينين، تعقيم كامل) لحالات Hepatitis B/C.',
          'فحص PT/INR و CBC و Liver Function Tests قبل القلع في حالات التليف الكبدي.'
        ],
        anesthesia: 'استخدام أقل جرعة فعالة من التخدير الموضعي؛ يُفضّل Articaine (يُستقلب جزئياً بالبلازما) أو Lidocaine بجرعات محدودة جداً.',
        drugs: [
          'تخفيض جرعة Paracetamol (لا تتجاوز 2g/يوم) أو تجنبه في التليف الشديد، وتجنب NSAIDs (تزيد النزف).',
          'تجنب Metronidazole و Erythromycin و Tetracycline في الفشل الكبدي الشديد.'
        ],
        postOp: 'إرقاء موضعي محكم مع خياطة ومراقبة النزف بعد القلع.'
      }
    },
    {
      id: 'allergy',
      nameAr: 'الحساسية الدوائية',
      nameEn: 'Drug Allergy & Hypersensitivity',
      category: 'Immunologic',
      risk: 'critical',
      statuses: [
        'Penicillin / Beta-Lactam Allergy (حساسية بنسلين / أموكسيسيلين)',
        'NSAIDs / Aspirin Allergy (حساسية مسكنات / أسبرين)',
        'Local Anesthesia / Sulfite Allergy (حساسية بنج موضعي أو سلفايت)',
        'Latex / Multiple Allergies (حساسية لاتكس أو حساسية متعددة)'
      ],
      medications: [
        'Allergic to Penicillin / Amoxicillin',
        'Allergic to NSAIDs / Aspirin',
        'Allergic to Lidocaine / Preservatives',
        'Allergic to Latex',
        'Antihistamines (Cetirizine / Loratadine)',
        'EpiPen (حساسية مفرطة سابقة)'
      ],
      note: {
        summary: 'توثيق نوع الحساسية بدقة يمنع حدوث الصدمة التأقية المهددة للحياة (Anaphylactic Shock) عند صرف المضاد الحيوي أو المسكن أو حقن البنج.',
        risks: [
          'طفح جلدي، وذمة وعائية (Angioedema)، ضيق تنفس، أو صدمة تأقية (Anaphylaxis) قاتلة.'
        ],
        preOp: [
          'التمييز بين الحساسية الحقيقية (طفح، تورم، اختناق) وبين الأعراض الجانبية العادية (غثيان أو دوار).',
          'التأكد من توفر حقيبة الطوارئ (Adrenaline 1:1000 IM, Hydrocortisone, Antihistamine) واستخدام قفازات Nitrile خالية من اللاتكس عند حساسية اللاتكس.'
        ],
        anesthesia: 'عند الاشتباه بحساسية البنج الموضعي يُؤجّل القلع ويُحوّل المريض لاختبار حساسية (Allergy Testing) أو استخدام مجموعة كيميائية بديلة خالية من المواد الحافظة.',
        drugs: [
          'بديل Penicillin / Amoxicillin: استخدم Clindamycin 300mg أو Azithromycin 500mg أو Erythromycin.',
          'بديل NSAIDs / Aspirin: استخدم Paracetamol.'
        ],
        postOp: 'تنبيه المريض للتوجه للطوارئ فوراً عند ظهور أي حكة أو تورم بالشفتين أو صعوبة تنفس.'
      }
    },
    {
      id: 'steroids',
      nameAr: 'تناول الكورتيزون / قصور الكظرية',
      nameEn: 'Steroid Therapy & Adrenal Suppression',
      category: 'Endocrine',
      risk: 'high',
      statuses: [
        'Current Long-Term Oral Steroids (يتناول كورتيزون فموي مستمر)',
        'Stopped Steroids Within Past 1 Year (أوقف الكورتيزون خلال آخر سنة)',
        'Addison Disease / Primary Adrenal Insufficiency (قصور كظري أولي)',
        'Immunosuppressants / Chemotherapy (مثبطات مناعة أو علاج كيماوي)'
      ],
      medications: [
        'Prednisolone (5mg – 20mg+)',
        'Dexamethasone',
        'Hydrocortisone',
        'Methotrexate / Azathioprine',
        'Biologic Immunosuppressants'
      ],
      note: {
        summary: 'الاستخدام المزمن للستيرويدات يثبط الغدة الكظرية (خطر الأزمة الكظرية Adrenal Crisis أثناء القلع) كما يضعف المناعة والتئام الجروح.',
        risks: [
          'هبوط حاد في ضغط الدم وصدمة (Adrenal Crisis) نتيجة عدم قدرة الجسم على إفراز الكورتيزول لمواجهة ضغط القلع.',
          'تأخر التئام الجرح وزيادة خطر العدوى بعد القلع.'
        ],
        preOp: [
          'التأكد من الجرعة والمدة (قاعدة 20mg Prednisolone يومياً لأكثر من أسبوعين خلال السنة الماضية).',
          'للقَلع الجراحي الصعب أو مرضى Addison: استشارة الطبيب لمضاعفة الجرعة الصباحية أو إعطاء غطاء Hydrocortisone قبل الإجراء.',
          'جدولة الموعد صباحاً وتقليل الألم والتوتر.'
        ],
        anesthesia: 'تخدير عميق وفعّال لتقليل التوتر الجسدي ومنع تحفيز الأزمة الكظرية.',
        drugs: [
          'مراعاة الحاجة لمضاد حيوي عند وجود عدوى أو تثبيط مناعي واضح.',
          'تجنب NSAIDs بجرعات عالية مع الكورتيزون لزيادة خطر قرحة المعدة والنزف الهضمي.'
        ],
        postOp: 'مراقبة ضغط الدم بعد القلع، ومتابعة الجرح لسرعة اكتشاف أي عدوى.'
      }
    },
    {
      id: 'thyroid',
      nameAr: 'اضطرابات الغدة الدرقية',
      nameEn: 'Thyroid Disorders (Hyper / Hypo)',
      category: 'Endocrine',
      risk: 'moderate',
      statuses: [
        'Controlled Hypothyroidism (قصور درقية مسيطر عليه)',
        'Controlled Hyperthyroidism (فرط نشاط درقية مسيطر عليه)',
        'Uncontrolled Hyperthyroidism (فرط نشاط غير مسيطر عليه — خطر العاصفة الدرقية!)',
        'Uncontrolled Hypothyroidism (قصور شديد غير مسيطر عليه)'
      ],
      medications: [
        'Levothyroxine (Euthyrox)',
        'Carbimazole / Methimazole',
        'Propylthiouracil (PTU)',
        'Propranolol (Beta-Blocker)'
      ],
      note: {
        summary: 'فرط نشاط الغدة الدرقية غير المسيطر عليه مع الأدرينالين والتوتر قد يسبب العاصفة الدرقية القاتلة (Thyroid Storm).',
        risks: [
          'العاصفة الدرقية (تسارع قلب خطير، حرارة عالية، اضطراب نظم) في فرط الدرقية غير المسيطر عليه.',
          'حساسية مفرطة للمهدئات والمخدرات المركزية وبطء الاستقلاب في القصور الشديد.'
        ],
        preOp: [
          'في الحالات غير المسيطر عليها: يُمنع القلع الاختياري ويُحال لطبيب الغدد الصماء أولاً.',
          'في الحالات المسيطر عليها (Euthyroid): القلع آمن مع متابعة النبض والضغط.'
        ],
        anesthesia: 'يُمنع استخدام الأدرينالين في فرط الدرقية غير المسيطر عليه — يُستخدم Plain Mepivacaine 3%؛ وفي المريض المسيطر عليه تُستخدم جرعة طبيعية بحذر.',
        drugs: [
          'تجنب Aspirin بجرعات عالية في فرط الدرقية (يزيد هرمون الدرقية الحر).',
          'تجنب المهدئات القوية والأفيونات في قصور الدرقية الشديد.'
        ],
        postOp: 'السيطرة الممتازة على الألم لمنع التوتر بعد القلع.'
      }
    },
    {
      id: 'epilepsy',
      nameAr: 'الصرع والتشنجات',
      nameEn: 'Epilepsy / Seizure Disorders',
      category: 'Neurologic',
      risk: 'moderate',
      statuses: [
        'Well-Controlled (مسيطر عليه — بدون نوبات منذ فترة طويلة)',
        'Poorly Controlled / Recent Seizures (نوبات متكررة مؤخراً)'
      ],
      medications: [
        'Valproic Acid (Depakine)',
        'Carbamazepine (Tegretol)',
        'Phenytoin (Epanutin)',
        'Levetiracetam (Keppra)',
        'Lamotrigine'
      ],
      note: {
        summary: 'قد تُثار نوبة صرع بسبب التوتر أو الإضاءة الساطعة أو نسيان الجرعة، كما أن بعض أدوية الصرع تسبب تضخم اللثة أو تؤثر على الصفائح والكبد.',
        risks: [
          'حدوث نوبة تشنج على كرسي الأسنان وخطر ابتلاع الأدوات أو عضّ اللسان.',
          'نزف إضافي لدى مستخدمي Valproic Acid (Depakine) بسبب تأثيره على الصفائح الدموية.',
          'تضخم اللثة (Gingival Hyperplasia) لدى مستخدمي Phenytoin.'
        ],
        preOp: [
          'التأكد من تناول المريض جرعته الدوائية صباحاً، وحجز موعد صباحي قليل التوتر، وتجنب توجيه ضوء الكرسي مباشرة للعينين.',
          'فحص CBC (الصفائح) لدى مستخدمي Valproic Acid أو Carbamazepine قبل الجراحة الواسعة.'
        ],
        anesthesia: 'تجنب الجرعات العالية من Lidocaine (السمية العصبية قد تحفز التشنج) مع Aspiration دقيق لمنع الحقن الوريدي.',
        drugs: [
          'تجنب Metronidazole و Erythromycin/Clarithromycin مع Carbamazepine (يرفع سميته بشكل خطير).',
          'تجنب Aspirin/NSAIDs مع Valproic Acid (يزيد خطر النزف).'
        ],
        postOp: 'إزالة جميع الشاش والأدوات الفضفاضة بحذر وتجهيز الخطة الفورية لحماية مجرى التنفس لو حدثت نوبة.'
      }
    },
    {
      id: 'bisphosphonates',
      nameAr: 'هشاشة العظام / البيسفوسفونيت',
      nameEn: 'Osteoporosis / Bisphosphonates (MRONJ Risk)',
      category: 'Musculoskeletal',
      risk: 'critical',
      statuses: [
        'Oral Bisphosphonates < 4 Years (فموي أقل من 4 سنوات — خطر منخفض)',
        'Oral Bisphosphonates > 4 Years or + Steroids (فموي > 4 سنوات — خطر متوسط)',
        'IV Bisphosphonates / Denosumab for Cancer (وريدي/حقن — خطر عالٍ جداً لـ MRONJ!)'
      ],
      medications: [
        'Alendronate (Fosamax — Oral)',
        'Risedronate / Ibandronate (Oral)',
        'Zoledronic Acid (Zometa — IV)',
        'Denosumab (Prolia / Xgeva — Injection)',
        'Calcium & Vitamin D Only (كالسيوم وفيتامين د فقط)'
      ],
      note: {
        summary: 'القلع لدى مستخدمي البيسفوسفونيت (خاصة الوريدي أو طويل الأمد) يحمل خطراً جدياً لحدوث نخر عظم الفك الدوائي (MRONJ).',
        risks: [
          'نخر عظم الفك المرتبط بالأدوية (Medication-Related Osteonecrosis of the Jaw — MRONJ) مع عدم التئام العظم المكشوف لأكثر من 8 أسابيع.'
        ],
        preOp: [
          'في حالات البيسفوسفونيت الوريدي (IV Zometa) أو Denosumab للأورام: يُتجنب القلع قدر الإمكان (يُفضّل علاج جذور وبتر التاج Coronectomy) أو التحويل لأخصائي جراحة الوجه والفكين.',
          'في الحالات الفموية لأكثر من 4 سنوات: استشارة الطبيب المعالج حول إمكانية Drug Holiday وتوقيع إقرار موافقة مستنيرة.'
        ],
        anesthesia: 'يفضّل تقليل مضيقات الأوعية (الأدرينالين) لتعزيز التروية الدموية للعظم عند الحاجة.',
        drugs: [
          'مضمضة Chlorhexidine 0.12% قبل وبعد القلع ومضاد حيوي وقائي في الحالات عالية الخطورة.'
        ],
        postOp: 'قلع بأقل رضّ ممكن (Atraumatic Extraction)، تنعيم الحواف العظمية الحادة، إغلاق الجرح الأولي بالخياطة (Primary Closure)، ومتابعة أسبوعية حتى التئام الغشاء المخاطي تماماً.'
      }
    },
    {
      id: 'peptic_ulcer',
      nameAr: 'قرحة المعدة وأمراض الجهاز الهضمي',
      nameEn: 'Peptic Ulcer / GERD / GI Disease',
      category: 'Gastrointestinal',
      risk: 'moderate',
      statuses: [
        'Active Peptic Ulcer / Gastritis (قرحة أو التهاب معدة نشط)',
        'History of Peptic Ulcer / GI Bleeding (قرحة أو نزف هضمي سابق)',
        'GERD / Acid Reflux (ارتجاع مريئي)'
      ],
      medications: [
        'Omeprazole / Esomeprazole / Pantoprazole (PPIs)',
        'Famotidine (H2 Blocker)',
        'Antacids (Gaviscon)',
        'H. Pylori Eradication Therapy'
      ],
      note: {
        summary: 'الاعتبار الأهم في جراحة الفم هو **الامتناع التام عن وصف NSAIDs والأسبرين والكورتيزون** لأنها تسبب نزفاً هضمياً حاداً أو ثقباً في القرحة.',
        risks: [
          'نزف معدي حاد أو تفاقم القرحة فور تناول Ibuprofen أو Diclofenac أو Aspirin.',
          'ارتجاع حمضي عند إمالة كرسي الأسنان بشكل مسطح تماماً (Supine).'
        ],
        preOp: [
          'إبقاء كرسي الأسنان بزاوية شبه جالسة (Semi-upright) لمرضى الارتجاع المريئي.'
        ],
        anesthesia: 'التخدير الموضعي القياسي آمن تماماً.',
        drugs: [
          'يُمنع تماماً صرف Aspirin و NSAIDs (Ibuprofen / Diclofenac / Naproxen / Meloxicam) والستيرويدات الفموية.',
          'المسكن الآمن هو Paracetamol 500–1000mg، ويُصرف مع طعام خفيف.'
        ],
        postOp: 'التنبيه على المريض بعدم أخذ أي مسكنات من الصيدلية تحتوي على بروفين أو فولتارين بعد القلع.'
      }
    },
    {
      id: 'pregnancy',
      nameAr: 'الحمل والرضاعة',
      nameEn: 'Pregnancy & Lactation',
      category: 'Obstetric',
      risk: 'moderate',
      statuses: [
        '1st Trimester (الأشهر الثلاثة الأولى — يُؤجّل القلع الاختياري)',
        '2nd Trimester (الثلث الثاني — الفترة الأكثر أماناً للقلع)',
        '3rd Trimester (الأشهر الثلاثة الأخيرة — حذر من الاستلقاء المسطح)',
        'Breastfeeding / Lactation (مرضع)'
      ],
      medications: [
        'Folic Acid / Prenatal Vitamins',
        'Iron / Calcium Supplements',
        'Low-Dose Aspirin / Clexane (مثبتات / مميعات حمل)',
        'Methyldopa / Labetalol (ضغط الحمل)'
      ],
      note: {
        summary: 'الثلث الثاني (الأسبوع 14–27) هو الفترة الأكثر أماناً لإجراءات جراحة الفم، مع اختيار دقيق للأدوية والوضعية الصحيحة على الكرسي.',
        risks: [
          'خطر الإجهاض أو تشوه الجنين بالأدوية والأشعة في الثلث الأول.',
          'متلازمة ضغط الوريد الأجوف السفلي (Supine Hypotensive Syndrome) عند الاستلقاء التام على الظهر في الثلث الثالث.'
        ],
        preOp: [
          'تأجيل القلع الاختياري في الثلث الأول ونهاية الثلث الثالث؛ تُعالج حالات الطوارئ والألم الحاد بأي وقت بعد استشارة طبيبة النسائية.',
          'تجنب الأشعة السينية إلا للضرورة القصوى مع استخدام المريول الرصاصي الواقي (Lead Apron + Thyroid Collar).',
          'في الثلث الثالث: إمالة المريضة قليلاً نحو اليسار (Left Lateral Tilt) بوضع وسادة تحت الورك الأيمن.'
        ],
        anesthesia: 'Lidocaine 2% مع Epinephrine 1:100,000 هو الخيار الأكثر أماناً (FDA Category B)؛ يُتجنب Prilocaine و Mepivacaine و Articaine قدر الإمكان.',
        drugs: [
          'المسكن الآمن: Paracetamol فقط — يُمنع تماماً Aspirin و NSAIDs (خاصة بالثلث الثالث لتأثيرها على القناة الشريانية للجنين).',
          'المضاد الحيوي الآمن: Amoxicillin أو Cephalexin أو Clindamycin (Category B) — يُمنع تماماً Tetracycline / Doxycycline و Metronidazole في الثلث الأول.'
        ],
        postOp: 'جلسات قصيرة مريحة مع متابعة التئام الجرح والتأكيد على عدم تناول أي مسكن دون استشارة الطبيب.'
      }
    }
  ];

  const RISK_BADGE = {
    critical: { label: 'عالي الخطورة • Critical', cls: 'bg-rose-100 text-rose-800 border-rose-300' },
    high: { label: 'انتباه سريري • High Alert', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
    moderate: { label: 'احتياط طبي • Caution', cls: 'bg-sky-100 text-sky-900 border-sky-300' }
  };

  function ensureModal() {
    let modal = document.getElementById('mhe-clinical-note-modal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'mhe-clinical-note-modal';
    modal.className = 'fixed inset-0 z-[9999] hidden items-center justify-center bg-slate-900/65 backdrop-blur-sm p-3 sm:p-5 no-print';
    modal.setAttribute('dir', 'rtl');
    modal.innerHTML = `
      <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
        <div class="bg-gradient-to-l from-[#0f2d59] to-[#0b6e4f] text-white px-4 py-3 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-[11px] font-bold text-emerald-200">دليل التداخلات السريرية مع جراحة الفم والقلع (Oral Surgery Clinical Note)</div>
            <h3 id="mhe-modal-title" class="text-sm sm:text-base font-extrabold truncate">ملاحظات المريض</h3>
          </div>
          <button type="button" id="mhe-modal-close" class="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center text-white font-bold text-lg shrink-0" aria-label="إغلاق">×</button>
        </div>
        <div id="mhe-modal-tabs" class="hidden flex-wrap gap-1.5 px-4 py-2 bg-slate-100 border-b border-slate-200"></div>
        <div id="mhe-modal-body" class="p-4 overflow-y-auto space-y-3 text-xs sm:text-sm text-slate-800 leading-relaxed"></div>
        <div class="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
          <span class="text-[11px] text-slate-500 font-semibold">مرجع تعليمي لطلبة جراحة الفم — استشر المشرف السريري قبل البدء</span>
          <button type="button" id="mhe-modal-ok" class="px-4 py-1.5 rounded-lg bg-[#0f2d59] hover:bg-slate-800 text-white text-xs font-bold">فهمت • إغلاق</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const close = () => {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    };
    modal.querySelector('#mhe-modal-close').addEventListener('click', close);
    modal.querySelector('#mhe-modal-ok').addEventListener('click', close);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) close();
    });
    return modal;
  }

  function renderConditionNoteHtml(cond, stateItem) {
    const rb = RISK_BADGE[cond.risk] || RISK_BADGE.moderate;
    const medsList = (stateItem?.meds || []).concat(stateItem?.customMed ? [stateItem.customMed] : []);
    return `
      <div class="p-3 rounded-xl border ${rb.cls} flex flex-wrap items-center justify-between gap-2">
        <div>
          <div class="font-extrabold text-sm">${cond.nameAr} <span class="font-latin text-xs opacity-80">(${cond.nameEn})</span></div>
          ${stateItem?.status ? `<div class="text-[11px] font-bold mt-0.5">الحالة المحددة: ${stateItem.status}</div>` : ''}
          ${medsList.length ? `<div class="text-[11px] mt-0.5"><strong>الأدوية المختارة:</strong> ${medsList.join(' • ')}</div>` : ''}
        </div>
        <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white/80 border">${rb.label}</span>
      </div>

      <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-semibold text-xs sm:text-sm">
        💡 <strong>الخلاصة السريرية:</strong> ${cond.note.summary}
      </div>

      <div class="p-3 rounded-xl bg-rose-50/70 border border-rose-200 space-y-1">
        <div class="font-extrabold text-rose-900 text-xs sm:text-sm">⚠️ ما الذي قد يحدث أثناء أو بعد جراحة الفم (Risks &amp; Complications):</div>
        <ul class="list-disc pr-5 space-y-1 text-slate-800 text-xs">
          ${cond.note.risks.map((r) => `<li>${r}</li>`).join('')}
        </ul>
      </div>

      <div class="p-3 rounded-xl bg-sky-50/70 border border-sky-200 space-y-1">
        <div class="font-extrabold text-sky-900 text-xs sm:text-sm">🔬 الإجراءات والفحوصات المطلوبة قبل القلع (Pre-Op Protocol):</div>
        <ul class="list-disc pr-5 space-y-1 text-slate-800 text-xs">
          ${cond.note.preOp.map((p) => `<li>${p}</li>`).join('')}
        </ul>
      </div>

      <div class="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200">
        <div class="font-extrabold text-indigo-900 text-xs sm:text-sm mb-1">💉 بروتوكول التخدير الموضعي (Local Anesthesia):</div>
        <p class="text-slate-800 text-xs">${cond.note.anesthesia}</p>
      </div>

      <div class="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
        <div class="font-extrabold text-emerald-900 text-xs sm:text-sm">💊 التداخلات الدوائية والوصفة (Medications &amp; Avoidances):</div>
        <ul class="list-disc pr-5 space-y-1 text-slate-800 text-xs">
          ${cond.note.drugs.map((d) => `<li>${d}</li>`).join('')}
        </ul>
      </div>

      <div class="p-3 rounded-xl bg-slate-100 border border-slate-300">
        <div class="font-extrabold text-slate-900 text-xs sm:text-sm mb-1">🏥 العناية أثناء وبعد القلع (Intra-Op &amp; Post-Op):</div>
        <p class="text-slate-800 text-xs">${cond.note.postOp}</p>
      </div>
    `;
  }

  function openClinicalNoteModal(condIds, stateMap, activeId) {
    const modal = ensureModal();
    const tabsEl = modal.querySelector('#mhe-modal-tabs');
    const bodyEl = modal.querySelector('#mhe-modal-body');
    const titleEl = modal.querySelector('#mhe-modal-title');
    const selectedConds = condIds.map((id) => CONDITIONS.find((c) => c.id === id)).filter(Boolean);
    if (!selectedConds.length) return;

    let currentId = activeId && condIds.includes(activeId) ? activeId : selectedConds[0].id;

    const render = () => {
      const activeCond = selectedConds.find((c) => c.id === currentId) || selectedConds[0];
      titleEl.textContent = selectedConds.length > 1
        ? `تداخلات جراحة الفم (${selectedConds.length} حالات مختارة) — ${activeCond.nameAr}`
        : `تداخلات جراحة الفم — ${activeCond.nameAr} (${activeCond.nameEn})`;

      if (selectedConds.length > 1) {
        tabsEl.classList.remove('hidden');
        tabsEl.classList.add('flex');
        tabsEl.innerHTML = selectedConds.map((c) => {
          const isAct = c.id === activeCond.id;
          return `<button type="button" data-tab-id="${c.id}" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${isAct ? 'bg-[#0f2d59] text-white border-[#0f2d59]' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}">${c.nameAr}</button>`;
        }).join('');
        tabsEl.querySelectorAll('button[data-tab-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            currentId = btn.dataset.tabId;
            render();
          });
        });
      } else {
        tabsEl.classList.add('hidden');
        tabsEl.classList.remove('flex');
      }

      bodyEl.innerHTML = renderConditionNoteHtml(activeCond, stateMap[activeCond.id]);
      bodyEl.scrollTop = 0;
    };

    render();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function mount(containerId, options = {}) {
    const root = document.getElementById(containerId);
    if (!root) return null;

    // State: map of conditionId -> { status, meds: [], customMed: '' }
    const state = {};
    let dropdownOpen = false;
    let searchTerm = '';

    function getSelectedIds() {
      return Object.keys(state);
    }

    function syncExternal() {
      const ids = getSelectedIds();
      // Update optional external badge
      if (options.countBadgeId) {
        const b = document.getElementById(options.countBadgeId);
        if (b) {
          b.textContent = ids.length
            ? `${ids.length} ${ids.length === 1 ? 'حالة مرضية محددة' : 'حالات مرضية محددة'}`
            : 'Medically Fit (سليم طبياً)';
        }
      }
      // Sync into legacy hidden/notes field if provided (so app.js saves full diseases & drugs automatically)
      if (options.syncNotesInputId) {
        const el = document.getElementById(options.syncNotesInputId);
        if (el) {
          if (!ids.length) {
            el.value = 'Medically Fit — No systemic disease or medications reported.';
          } else {
            el.value = ids.map((id) => {
              const c = CONDITIONS.find((x) => x.id === id);
              const s = state[id];
              const meds = [...(s.meds || []), s.customMed].filter(Boolean).join(', ') || 'No meds selected';
              return `${c.nameEn} (${c.nameAr}) [${s.status}] — Meds: ${meds}`;
            }).join(' | ');
          }
        }
      }
      if (typeof options.onChange === 'function') {
        options.onChange(getSummaryObject());
      }
    }

    function getSummaryObject() {
      return getSelectedIds().map((id) => {
        const c = CONDITIONS.find((x) => x.id === id);
        return {
          id,
          nameAr: c.nameAr,
          nameEn: c.nameEn,
          status: state[id].status,
          medications: [...state[id].meds, state[id].customMed].filter(Boolean)
        };
      });
    }

    function toggleCondition(id) {
      if (state[id]) {
        delete state[id];
      } else {
        const c = CONDITIONS.find((x) => x.id === id);
        if (!c) return;
        state[id] = {
          status: c.statuses[0],
          meds: [],
          customMed: ''
        };
      }
      render();
      syncExternal();
    }

    function clearAll() {
      Object.keys(state).forEach((k) => delete state[k]);
      dropdownOpen = false;
      render();
      syncExternal();
    }

    function render() {
      const selectedIds = getSelectedIds();
      const filtered = CONDITIONS.filter((c) => {
        if (!searchTerm.trim()) return true;
        const q = searchTerm.trim().toLowerCase();
        return c.nameAr.toLowerCase().includes(q) || c.nameEn.toLowerCase().includes(q) || c.category.toLowerCase().includes(q);
      });

      root.innerHTML = `
        <div class="space-y-2 text-xs" dir="rtl">
          <!-- Top Selector Bar (Screen) -->
          <div class="flex flex-wrap items-center justify-between gap-2 bg-white p-2 rounded-lg border border-slate-300 no-print">
            <div class="relative flex-1 min-w-[220px]">
              <button type="button" class="mhe-toggle-dd w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border-2 ${selectedIds.length ? 'border-rose-400 bg-rose-50/60 text-rose-900' : 'border-slate-300 bg-slate-50 text-slate-800'} font-bold text-xs hover:border-[#0f2d59] transition">
                <span class="truncate">
                  ${selectedIds.length
                    ? `🩺 الأمراض المحددة (${selectedIds.length}): ${selectedIds.map((id) => CONDITIONS.find((c) => c.id === id)?.nameAr).join(' + ')}`
                    : '📋 اضغط لاختيار الأمراض الجهازية للمريض (يمكن اختيار أكثر من مرض)...'}
                </span>
                <span class="shrink-0 text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-white border border-slate-300">${dropdownOpen ? '▲ إغلاق' : '▼ فتح القائمة'}</span>
              </button>

              <!-- Multi-Checkbox Dropdown Panel -->
              <div class="mhe-dd-panel ${dropdownOpen ? '' : 'hidden'} mt-1.5 p-2 bg-white border-2 border-[#0f2d59] rounded-xl shadow-xl space-y-2">
                <div class="flex items-center gap-1.5">
                  <input type="text" class="mhe-search flex-1 px-2.5 py-1 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0f2d59]" placeholder="🔍 ابحث عن مرض (مثال: سكري، Diabetes، ضغط، نزف، قلب...)" value="${searchTerm.replace(/"/g, '&quot;')}">
                  <button type="button" class="mhe-close-dd px-2.5 py-1 rounded-lg bg-[#0f2d59] text-white text-[11px] font-bold">تم ✓</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto p-0.5">
                  ${filtered.map((c) => {
                    const checked = Boolean(state[c.id]);
                    const rb = RISK_BADGE[c.risk] || RISK_BADGE.moderate;
                    return `
                      <label class="flex items-center justify-between gap-2 p-1.5 rounded-lg border cursor-pointer transition ${checked ? 'bg-rose-50 border-rose-400 ring-1 ring-rose-300' : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100'}">
                        <span class="flex items-center gap-2 min-w-0">
                          <input type="checkbox" class="mhe-cond-cb w-4 h-4 accent-rose-600 shrink-0" data-id="${c.id}" ${checked ? 'checked' : ''}>
                          <span class="min-w-0">
                            <span class="block font-bold text-slate-900 text-[11px] truncate">${c.nameAr}</span>
                            <span class="block font-latin text-[10px] text-slate-500 truncate">${c.nameEn}</span>
                          </span>
                        </span>
                        <span class="px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0 ${rb.cls}">${c.risk === 'critical' ? 'حرج' : c.risk === 'high' ? 'مهم' : 'حذر'}</span>
                      </label>
                    `;
                  }).join('')}
                </div>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-1.5 shrink-0">
              <button type="button" class="mhe-fit-btn px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${!selectedIds.length ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50'}">
                ✅ سليم طبياً (No Disease)
              </button>
              ${selectedIds.length ? `
                <button type="button" class="mhe-open-all-notes px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold bg-amber-500 hover:bg-amber-600 text-white shadow-sm flex items-center gap-1">
                  📖 قراءة تداخلات جراحة الفم (${selectedIds.length})
                </button>
              ` : ''}
            </div>
          </div>

          <!-- Medically Fit Status Banner (when no diseases selected) -->
          ${!selectedIds.length ? `
            <div class="p-2 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 flex flex-wrap items-center justify-between gap-2">
              <span class="font-bold text-[11px]">✅ الحالة الطبية: سليم طبياً (Medically Fit — No Systemic Disease / No Current Medications)</span>
              <span class="text-[10px] text-emerald-700 font-semibold no-print">اختر مرضاً أو أكثر من القائمة أعلاه لتحديد أدويته وقراءة تداخلاته مع جراحة الفم</span>
            </div>
          ` : `
            <!-- Selected Diseases Cards with Medications & Clickable Oral Surgery Notes -->
            <div class="space-y-2">
              ${selectedIds.map((id) => {
                const c = CONDITIONS.find((x) => x.id === id);
                const s = state[id];
                const rb = RISK_BADGE[c.risk] || RISK_BADGE.moderate;
                return `
                  <div class="bg-white rounded-xl border-2 border-slate-300 p-2.5 space-y-2 shadow-sm">
                    <div class="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${rb.cls}">${c.nameAr} • ${c.nameEn}</span>
                      </div>
                      <div class="flex items-center gap-1.5 no-print">
                        <button type="button" class="mhe-note-btn px-2.5 py-1 rounded-lg bg-[#0f2d59] hover:bg-sky-900 text-white text-[11px] font-bold flex items-center gap-1 shadow-sm" data-id="${c.id}">
                          📖 ملاحظة التداخل مع جراحة الفم (Note)
                        </button>
                        <button type="button" class="mhe-remove-btn w-6 h-6 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs flex items-center justify-center" data-id="${c.id}" title="إزالة المرض">×</button>
                      </div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-12 gap-2 items-start">
                      <!-- Disease Status Dropdown -->
                      <div class="md:col-span-4">
                        <label class="block text-[10px] font-bold text-slate-600 mb-0.5">حالة المرض / السيطرة (Status):</label>
                        <select class="mhe-status-sel w-full p-1 bg-slate-50 border border-slate-300 rounded text-[11px] font-semibold text-slate-900" data-id="${c.id}">
                          ${c.statuses.map((st) => `<option ${st === s.status ? 'selected' : ''}>${st}</option>`).join('')}
                        </select>
                      </div>

                      <!-- Per-Disease Medications Multi-Select Checkboxes -->
                      <div class="md:col-span-8">
                        <label class="block text-[10px] font-bold text-slate-600 mb-1">💊 الأدوية التي يتناولها المريض لهذا المرض (Medications Taken):</label>
                        <div class="flex flex-wrap gap-1.5 mb-1.5">
                          ${c.medications.map((med) => {
                            const mChecked = s.meds.includes(med);
                            return `
                              <label class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold cursor-pointer transition ${mChecked ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'}">
                                <input type="checkbox" class="mhe-med-cb hidden" data-id="${c.id}" data-med="${med.replace(/"/g, '&quot;')}" ${mChecked ? 'checked' : ''}>
                                <span>${mChecked ? '✓ ' : '+ '}${med}</span>
                              </label>
                            `;
                          }).join('')}
                        </div>
                        <input type="text" class="mhe-custom-med w-full px-2 py-1 rounded border border-slate-300 bg-slate-50 text-[11px]" data-id="${c.id}" placeholder="أدوية أخرى أو الجرعة (مثال: Glucophage 500mg مرتين يومياً)..." value="${(s.customMed || '').replace(/"/g, '&quot;')}">
                      </div>
                    </div>

                    <!-- Quick Clinical Preview Note Strip (Clickable) -->
                    <div class="mhe-note-btn cursor-pointer p-1.5 px-2.5 rounded-lg bg-amber-50 hover:bg-amber-100/80 border border-amber-200 text-amber-950 text-[11px] flex items-center justify-between gap-2 transition" data-id="${c.id}">
                      <span>⚠️ <strong>تنبيه جراحة الفم:</strong> ${c.note.summary}</span>
                      <span class="shrink-0 font-extrabold text-[#0f2d59] underline no-print">اقرأ التفاصيل ←</span>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      `;

      // Wire events
      const toggleBtn = root.querySelector('.mhe-toggle-dd');
      if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
          dropdownOpen = !dropdownOpen;
          render();
          if (dropdownOpen) root.querySelector('.mhe-search')?.focus();
        });
      }
      const closeBtn = root.querySelector('.mhe-close-dd');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          dropdownOpen = false;
          render();
        });
      }
      const searchInput = root.querySelector('.mhe-search');
      if (searchInput) {
        searchInput.addEventListener('input', (e) => {
          searchTerm = e.target.value;
          const pos = e.target.selectionStart;
          render();
          const nextInput = root.querySelector('.mhe-search');
          if (nextInput) {
            nextInput.focus();
            try { nextInput.setSelectionRange(pos, pos); } catch (_) {}
          }
        });
      }
      root.querySelectorAll('.mhe-cond-cb').forEach((cb) => {
        cb.addEventListener('change', () => toggleCondition(cb.dataset.id));
      });
      const fitBtn = root.querySelector('.mhe-fit-btn');
      if (fitBtn) fitBtn.addEventListener('click', clearAll);

      const allNotesBtn = root.querySelector('.mhe-open-all-notes');
      if (allNotesBtn) {
        allNotesBtn.addEventListener('click', () => openClinicalNoteModal(getSelectedIds(), state));
      }
      root.querySelectorAll('.mhe-note-btn').forEach((btn) => {
        btn.addEventListener('click', () => openClinicalNoteModal(getSelectedIds(), state, btn.dataset.id));
      });
      root.querySelectorAll('.mhe-remove-btn').forEach((btn) => {
        btn.addEventListener('click', () => toggleCondition(btn.dataset.id));
      });
      root.querySelectorAll('.mhe-status-sel').forEach((sel) => {
        sel.addEventListener('change', () => {
          if (state[sel.dataset.id]) {
            state[sel.dataset.id].status = sel.value;
            syncExternal();
          }
        });
      });
      root.querySelectorAll('.mhe-med-cb').forEach((cb) => {
        cb.addEventListener('change', () => {
          const item = state[cb.dataset.id];
          if (!item) return;
          const med = cb.dataset.med;
          if (cb.checked) {
            if (!item.meds.includes(med)) item.meds.push(med);
          } else {
            item.meds = item.meds.filter((m) => m !== med);
          }
          render();
          syncExternal();
        });
      });
      root.querySelectorAll('.mhe-custom-med').forEach((inp) => {
        inp.addEventListener('input', () => {
          if (state[inp.dataset.id]) {
            state[inp.dataset.id].customMed = inp.value;
            syncExternal();
          }
        });
      });
    }

    render();
    syncExternal();

    return {
      getSelected: getSummaryObject,
      toggleCondition,
      clearAll,
      openNotes: (id) => openClinicalNoteModal(getSelectedIds(), state, id)
    };
  }

  window.MedicalHistoryEngine = {
    CONDITIONS,
    mount,
    openClinicalNoteModal
  };
})();
