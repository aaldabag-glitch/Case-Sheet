/**
 * Interactive Medical History, Disease-Linked Medications & Oral Surgery Clinical Notes Engine (English)
 * Supports multi-disease selection (checkbox dropdown), per-disease medications, and clickable
 * evidence-based Oral Surgery clinical interaction notes (modal reader).
 */
(function () {
  'use strict';

  const CONDITIONS = [
    {
      id: 'diabetes',
      nameEn: 'Diabetes Mellitus',
      category: 'Endocrine',
      risk: 'high',
      statuses: [
        'Controlled (HbA1c < 7%, RBS 70–200 mg/dL)',
        'Uncontrolled / Hyperglycemic (RBS > 200 mg/dL)',
        'Type 1 — Insulin Dependent (IDDM)',
        'Type 2 — Oral Hypoglycemics (NIDDM)',
        'Gestational Diabetes'
      ],
      medications: [
        'Metformin (Glucophage)',
        'Insulin (Rapid / Basal / Mixed)',
        'Glibenclamide / Glimepiride (Sulfonylureas)',
        'Sitagliptin / Vildagliptin (DPP-4 Inhibitors)',
        'Empagliflozin / Dapagliflozin (SGLT2 Inhibitors)',
        'Diet Controlled Only'
      ],
      note: {
        summary: 'Diabetes impairs wound healing and host immunity, and places the patient at risk of acute hypoglycemia in the dental chair during oral surgery.',
        risks: [
          'Delayed wound healing, alveolar osteitis (dry socket), and increased risk of post-extraction bacterial or fungal infection.',
          'Acute hypoglycemia on the dental chair—especially in patients on Insulin or Sulfonylureas who skipped a meal.',
          'Severe post-operative infection or ketoacidosis in poorly controlled patients.'
        ],
        preOp: [
          'Check Random Blood Sugar (RBS) before extraction: safe routine range is 70–200 mg/dL (HbA1c < 7–8%).',
          'Defer elective extraction and refer to physician if RBS > 250–300 mg/dL or ketones/symptoms are present.',
          'Schedule a short morning appointment after the patient has eaten breakfast and taken their usual medication.'
        ],
        anesthesia: 'Lidocaine 2% with 1:100,000 Epinephrine is safe in controlled diabetics in standard doses; avoid excessive epinephrine in poorly controlled cases as it elevates blood glucose.',
        drugs: [
          'Keep a fast-acting oral glucose source (sweet juice / glucose gel) chairside for emergency hypoglycemia.',
          'Prescribe prophylactic/therapeutic antibiotics (e.g., Amoxicillin, or Clindamycin if allergic) when active infection is present or glycemic control is poor.',
          'Use caution with systemic corticosteroids (raise blood glucose) and high-dose Aspirin/NSAIDs with certain oral hypoglycemics.'
        ],
        postOp: 'Reinforce strict oral hygiene, provide soft-diet guidance so the patient does not skip meals, and review healing within 48–72 hours.'
      }
    },
    {
      id: 'hypertension',
      nameEn: 'Hypertension',
      category: 'Cardiovascular',
      risk: 'high',
      statuses: [
        'Controlled on Medication (< 140/90 mmHg)',
        'Stage 1–2 Elevated (140/90 – 179/109 mmHg)',
        'Uncontrolled / Hypertensive Crisis (≥ 180/110 mmHg — Defer)',
        'Borderline / White-Coat Hypertension'
      ],
      medications: [
        'Amlodipine (Calcium Channel Blocker)',
        'Losartan / Valsartan (ARBs)',
        'Lisinopril / Captopril / Enalapril (ACE Inhibitors)',
        'Bisoprolol / Atenolol / Propranolol (Beta-Blockers)',
        'Hydrochlorothiazide / Furosemide (Diuretics)',
        'Irregular / Non-Compliant with Medication'
      ],
      note: {
        summary: 'Uncontrolled hypertension combined with surgical stress and epinephrine can trigger severe post-extraction bleeding, hypertensive crisis, myocardial ischemia, or stroke.',
        risks: [
          'Prolonged post-extraction hemorrhage due to elevated vascular pressure.',
          'Acute hypertensive crisis, angina, or cerebrovascular event triggered by pain and anxiety.',
          'Orthostatic hypotension (dizziness/syncope) when rising rapidly from the dental chair due to antihypertensives.'
        ],
        preOp: [
          'Measure blood pressure before treatment: if BP ≥ 180/110 mmHg, defer elective extraction immediately and refer to physician.',
          'Confirm the patient took their morning antihypertensive dose and apply a Stress Reduction Protocol.'
        ],
        anesthesia: 'Limit Epinephrine to a maximum of 0.04 mg (max 2 cartridges of 2% Lidocaine with 1:100,000 Epinephrine) with slow aspiration. Avoid epinephrine with non-selective Beta-Blockers (e.g., Propranolol); use 3% Plain Mepivacaine when indicated.',
        drugs: [
          'Avoid prolonged NSAIDs (> 3–4 days, e.g., Ibuprofen/Diclofenac) as they elevate BP and antagonize ACEi/ARBs/Beta-Blockers; prefer Paracetamol.',
          'Note possible drug-induced gingival hyperplasia in patients taking Amlodipine or Nifedipine.'
        ],
        postOp: 'Raise the chair slowly before standing, and verify complete hemostasis (pressure pack / Surgicel) prior to dismissal.'
      }
    },
    {
      id: 'bleeding',
      nameEn: 'Bleeding Disorders & Anticoagulants',
      category: 'Hematologic',
      risk: 'critical',
      statuses: [
        'On Antiplatelet Therapy (Aspirin / Clopidogrel)',
        'On Anticoagulant Therapy (Warfarin / DOACs)',
        'Hemophilia A or B',
        'von Willebrand Disease / Thrombocytopenia',
        'History of Prolonged Post-Extraction Bleeding'
      ],
      medications: [
        'Aspirin 75–100 mg (Low Dose)',
        'Clopidogrel (Plavix)',
        'Dual Antiplatelet Therapy (Aspirin + Plavix)',
        'Warfarin (Coumadin)',
        'Apixaban / Rivaroxaban / Dabigatran (DOACs)',
        'Heparin / Enoxaparin (Clexane)',
        'Factor VIII / IX Replacement'
      ],
      note: {
        summary: 'Dental extraction can cause life-threatening hemorrhage unless coagulation status is verified and local hemostatic measures are prepared; never discontinue blood thinners without physician approval.',
        risks: [
          'Severe prolonged post-extraction hemorrhage and deep floor-of-mouth hematoma (airway risk) after nerve blocks.',
          'Fatal thromboembolism/stroke if the patient stops Aspirin, Warfarin, or Clopidogrel without cardiologist approval.'
        ],
        preOp: [
          'For Warfarin: check INR within 24–72 hours prior to surgery—simple extraction is generally safe at INR ≤ 3.0–3.5 with thorough local hemostasis.',
          'For thrombocytopenia or hemophilia: check CBC (Platelets > 50,000), PT/PTT, and coordinate factor replacement with hematologist.',
          'Do NOT stop low-dose Aspirin (75–100 mg) for routine simple extractions; rely on local hemostatic measures.'
        ],
        anesthesia: 'Prefer local infiltration or intraligamentary anesthesia; avoid Inferior Alveolar Nerve Block in severe coagulopathies (unreplaced hemophilia or very high INR) to prevent deep space hematoma.',
        drugs: [
          'Strictly AVOID Aspirin and NSAIDs (Ibuprofen, Diclofenac, Naproxen) due to bleeding risk and Warfarin interaction; prescribe Paracetamol only.',
          'Avoid Metronidazole and Macrolides (Erythromycin/Clarithromycin) in Warfarin patients as they markedly elevate INR.',
          'Prepare 4.8% Tranexamic Acid mouthwash or gauze soak.'
        ],
        postOp: 'Mandatory local hemostasis: pack socket with Gelfoam/Surgicel, place figure-of-8 sutures, apply firm pressure with Tranexamic-acid-soaked gauze for 30–45 min, and confirm complete clot stability before dismissal.'
      }
    },
    {
      id: 'cardiac',
      nameEn: 'Cardiovascular / IHD / Valvular Disease',
      category: 'Cardiovascular',
      risk: 'critical',
      statuses: [
        'Stable Angina / Controlled IHD',
        'Recent MI or Coronary Stent (< 6 Months — Defer Elective Surgery)',
        'Prosthetic Heart Valve / History of Infective Endocarditis',
        'Heart Failure / Arrhythmia / Pacemaker'
      ],
      medications: [
        'Nitroglycerin (Sublingual Tablets / Spray)',
        'Aspirin / Clopidogrel (Plavix)',
        'Atorvastatin / Rosuvastatin (Statins)',
        'Bisoprolol / Carvedilol (Beta-Blockers)',
        'Digoxin / Amiodarone',
        'Warfarin / DOACs'
      ],
      note: {
        summary: 'Cardiac patients require strict stress reduction, epinephrine limitation, chairside nitroglycerin availability, and evaluation for Infective Endocarditis (IE) antibiotic prophylaxis.',
        risks: [
          'Acute angina attack, myocardial infarction, or arrhythmia precipitated by surgical pain and anxiety.',
          'Infective Endocarditis (IE) in patients with prosthetic valves, previous IE, or unrepaired cyanotic congenital heart disease.',
          'Electromagnetic interference with older pacemakers from electrosurgery or ultrasonic devices.'
        ],
        preOp: [
          'Defer elective oral surgery for 6 months following Myocardial Infarction (MI) or coronary stent placement; obtain cardiologist clearance.',
          'Keep the patient’s sublingual Nitroglycerin immediately accessible on the bracket table.',
          'AHA IE Prophylaxis (high-risk cardiac conditions only): Amoxicillin 2g PO 30–60 min pre-op (or Clindamycin 600mg / Azithromycin 500mg if penicillin-allergic).'
        ],
        anesthesia: 'Achieve profound pain control while limiting Epinephrine to max 0.04 mg (max 2 cartridges of 1:100,000) with careful aspiration.',
        drugs: [
          'Avoid Macrolides (Erythromycin/Clarithromycin) with Digoxin, Statins, or Amiodarone (toxicity/arrhythmia risk).',
          'Avoid NSAIDs in heart failure or patients on anticoagulants/antiplatelets.'
        ],
        postOp: 'Keep appointments short and morning-scheduled, ensure meticulous local hemostasis, and monitor vital signs.'
      }
    },
    {
      id: 'asthma',
      nameEn: 'Bronchial Asthma & COPD',
      category: 'Respiratory',
      risk: 'moderate',
      statuses: [
        'Mild Intermittent — Well Controlled',
        'Moderate Persistent — Daily Inhalers',
        'Severe / Recent Exacerbation or Steroid-Dependent'
      ],
      medications: [
        'Salbutamol / Albuterol Inhaler (Ventolin)',
        'Budesonide / Fluticasone Inhaler (Symbicort / Seretide)',
        'Montelukast (Singulair)',
        'Theophylline',
        'Oral Prednisolone (Systemic Steroids)'
      ],
      note: {
        summary: 'Surgical stress, sulfite preservatives in local anesthetics, or Aspirin/NSAIDs can precipitate an acute bronchospasm attack in the dental chair.',
        risks: [
          'Acute asthma attack (wheezing, dyspnea, hypoxia) triggered by anxiety, dust, or fluid aspiration.',
          'Aspirin-Exacerbated Respiratory Disease (AERD) triggered by Aspirin or NSAIDs.'
        ],
        preOp: [
          'Confirm the patient brought their short-acting rescue inhaler (Salbutamol / Ventolin) and place it chairside.',
          'Defer elective extraction if the patient is actively wheezing or recovering from an acute exacerbation.'
        ],
        anesthesia: 'In severe or sulfite-sensitive asthmatics, prefer sulfite-free plain local anesthetic (e.g., 3% Plain Mepivacaine) because epinephrine cartridges contain sodium metabisulfite preservative.',
        drugs: [
          'Avoid Aspirin and NSAIDs (Ibuprofen, Diclofenac); prescribe Paracetamol as the safest first-line analgesic.',
          'Avoid Erythromycin/Clarithromycin in patients taking Theophylline (risk of Theophylline toxicity).',
          'Avoid respiratory-depressant sedatives/opioids.'
        ],
        postOp: 'Maintain a semi-upright chair position with high-volume suction to prevent airway irritation.'
      }
    },
    {
      id: 'renal',
      nameEn: 'Renal Disease / Hemodialysis',
      category: 'Renal',
      risk: 'high',
      statuses: [
        'Mild–Moderate Chronic Kidney Disease (CKD)',
        'End-Stage Renal Disease on Hemodialysis',
        'Renal Transplant Recipient (On Immunosuppressants)'
      ],
      medications: [
        'Hemodialysis with Heparin',
        'Antihypertensives',
        'Erythropoietin / Iron Supplements',
        'Tacrolimus / Cyclosporine / Prednisolone',
        'Vitamin D / Phosphate Binders'
      ],
      note: {
        summary: 'Renal patients carry high bleeding risk (uremic platelet dysfunction + dialysis heparin) and require avoidance/dose-adjustment of nephrotoxic or renally excreted drugs.',
        risks: [
          'Severe post-extraction bleeding if surgery is performed on the same day as hemodialysis (circulating heparin).',
          'Drug toxicity and worsening renal failure from nephrotoxic analgesics or unadjusted antibiotics.',
          'Associated hypertension, anemia, and immunosuppression (in transplant recipients).'
        ],
        preOp: [
          'Schedule extraction on the DAY AFTER hemodialysis when heparin effect has cleared and uremic toxins are lowest.',
          'NEVER measure blood pressure or place an IV line in the arm containing the AV Dialysis Fistula.',
          'Check BP, CBC/bleeding profile, and obtain nephrologist clearance.'
        ],
        anesthesia: 'Lidocaine 2% is safe (metabolized hepatically); monitor epinephrine dose carefully if hypertensive.',
        drugs: [
          'Strictly AVOID NSAIDs (Ibuprofen, Diclofenac, Naproxen — nephrotoxic); use dose-adjusted Paracetamol.',
          'Avoid Tetracyclines and Aminoglycosides; adjust dosing interval of Amoxicillin or Clindamycin according to GFR.'
        ],
        postOp: 'Apply thorough local hemostasis (Gelfoam + sutures) and monitor healing closely for infection.'
      }
    },
    {
      id: 'liver',
      nameEn: 'Liver Disease / Hepatitis / Cirrhosis',
      category: 'Hepatic',
      risk: 'high',
      statuses: [
        'Hepatitis B or C Carrier',
        'Chronic Hepatitis / Mild Hepatic Impairment',
        'Liver Cirrhosis / Advanced Hepatic Failure (High Bleeding Risk)'
      ],
      medications: [
        'Entecavir / Tenofovir (Antivirals)',
        'Lactulose / Rifaximin',
        'Spironolactone / Furosemide',
        'Propranolol',
        'No Current Medication'
      ],
      note: {
        summary: 'Advanced liver disease reduces clotting factor synthesis (bleeding risk) and impairs metabolism of amide anesthetics and analgesics, while viral hepatitis demands strict infection control.',
        risks: [
          'Excessive post-extraction bleeding from impaired clotting factor synthesis (elevated PT/INR) and thrombocytopenia.',
          'Systemic toxicity from amide local anesthetics and hepatotoxic drugs (high-dose Paracetamol).'
        ],
        preOp: [
          'Enforce strict Universal Infection Control Precautions (double gloves, eye shield, rigorous sterilization) for Hepatitis B/C.',
          'Check PT/INR, CBC (platelets), and Liver Function Tests prior to extraction in cirrhotic patients.'
        ],
        anesthesia: 'Use the minimum effective dose of local anesthetic; Articaine (partially metabolized by plasma esterases) or conservative doses of Lidocaine are preferred.',
        drugs: [
          'Limit Paracetamol to max 2g/day (or avoid in severe cirrhosis) and avoid NSAIDs due to bleeding/GI risk.',
          'Avoid Metronidazole, Erythromycin, and Tetracycline in severe hepatic failure.'
        ],
        postOp: 'Ensure strict local hemostasis with suturing and monitor closely for delayed bleeding.'
      }
    },
    {
      id: 'allergy',
      nameEn: 'Drug Allergy & Hypersensitivity',
      category: 'Immunologic',
      risk: 'critical',
      statuses: [
        'Penicillin / Beta-Lactam Allergy',
        'NSAIDs / Aspirin Allergy',
        'Local Anesthetic / Sulfite Allergy',
        'Latex or Multiple Drug Allergies'
      ],
      medications: [
        'Allergic to Penicillin / Amoxicillin',
        'Allergic to NSAIDs / Aspirin',
        'Allergic to Lidocaine / Preservatives',
        'Allergic to Latex',
        'Antihistamines (Cetirizine / Loratadine)',
        'Carries EpiPen (History of Anaphylaxis)'
      ],
      note: {
        summary: 'Accurate allergy documentation prevents life-threatening anaphylactic shock when prescribing antibiotics, analgesics, or administering local anesthesia.',
        risks: [
          'Urticaria, facial/lip angioedema, bronchospasm, or fatal anaphylactic shock.'
        ],
        preOp: [
          'Distinguish true IgE-mediated allergy (rash, swelling, wheezing) from minor side effects (GI upset, vasovagal syncope).',
          'Ensure emergency kit is ready (Epinephrine 1:1000 IM, Hydrocortisone, Antihistamine) and use Latex-free Nitrile gloves if latex-allergic.'
        ],
        anesthesia: 'If true local anesthetic allergy is suspected, defer elective extraction and refer for allergist skin-challenge testing or use preservative-free alternative class.',
        drugs: [
          'Penicillin alternative: prescribe Clindamycin 300mg, Azithromycin 500mg, or Erythromycin.',
          'NSAIDs/Aspirin alternative: prescribe Paracetamol.'
        ],
        postOp: 'Instruct the patient to seek emergency care immediately if itching, lip/tongue swelling, or breathing difficulty occurs.'
      }
    },
    {
      id: 'steroids',
      nameEn: 'Steroid Therapy & Adrenal Suppression',
      category: 'Endocrine',
      risk: 'high',
      statuses: [
        'Current Long-Term Oral Corticosteroids',
        'Stopped Systemic Steroids Within Past 1 Year',
        'Addison Disease / Primary Adrenal Insufficiency',
        'On Immunosuppressants / Chemotherapy'
      ],
      medications: [
        'Prednisolone (5mg – 20mg+)',
        'Dexamethasone',
        'Hydrocortisone',
        'Methotrexate / Azathioprine',
        'Biologic Immunosuppressants'
      ],
      note: {
        summary: 'Chronic corticosteroid use suppresses the HPA axis (risk of acute adrenal crisis during surgery) and impairs wound healing and immunity.',
        risks: [
          'Acute adrenal crisis (severe hypotension, collapse, shock) due to inability to mount a cortisol stress response.',
          'Delayed socket healing and increased susceptibility to post-operative infection.'
        ],
        preOp: [
          'Evaluate dose and duration (e.g., ≥ 20mg Prednisolone daily for > 2 weeks within the past year).',
          'For complex surgical extractions or primary Addison disease: consult physician regarding doubling the morning steroid dose or giving IV/IM Hydrocortisone cover.',
          'Schedule a short morning appointment with strict pain and anxiety control.'
        ],
        anesthesia: 'Provide profound local anesthesia to minimize physiological surgical stress.',
        drugs: [
          'Consider antibiotic coverage if immunosuppressed or active infection is present.',
          'Avoid combining high-dose NSAIDs with systemic steroids (high risk of peptic ulceration and GI bleed).'
        ],
        postOp: 'Monitor blood pressure post-operatively and follow up early to detect any wound infection.'
      }
    },
    {
      id: 'thyroid',
      nameEn: 'Thyroid Disorders (Hyper / Hypo)',
      category: 'Endocrine',
      risk: 'moderate',
      statuses: [
        'Controlled Hypothyroidism (Euthyroid)',
        'Controlled Hyperthyroidism (Euthyroid)',
        'Uncontrolled Hyperthyroidism (Risk of Thyroid Storm — Defer!)',
        'Uncontrolled Severe Hypothyroidism (Myxedema Risk — Defer!)'
      ],
      medications: [
        'Levothyroxine (Euthyrox)',
        'Carbimazole / Methimazole',
        'Propylthiouracil (PTU)',
        'Propranolol (Beta-Blocker)'
      ],
      note: {
        summary: 'Uncontrolled hyperthyroidism combined with epinephrine and surgical stress can trigger a fatal Thyroid Storm.',
        risks: [
          'Thyroid storm (severe tachycardia, hyperthermia, arrhythmia, shock) in uncontrolled hyperthyroidism.',
          'Exaggerated sensitivity to CNS depressants/opioids and delayed healing in severe uncontrolled hypothyroidism.'
        ],
        preOp: [
          'Defer all elective oral surgery in uncontrolled hyper- or hypothyroidism and refer to an endocrinologist first.',
          'Controlled (euthyroid) patients may undergo routine extraction safely with vital sign monitoring.'
        ],
        anesthesia: 'Strictly AVOID Epinephrine in uncontrolled hyperthyroidism—use 3% Plain Mepivacaine; in controlled euthyroid patients standard LA with epinephrine can be used cautiously.',
        drugs: [
          'Avoid high-dose Aspirin in hyperthyroidism (displaces free thyroid hormone).',
          'Avoid strong sedatives and opioid analgesics in severe hypothyroidism.'
        ],
        postOp: 'Ensure effective post-operative pain control to keep stress hormones low.'
      }
    },
    {
      id: 'epilepsy',
      nameEn: 'Epilepsy / Seizure Disorders',
      category: 'Neurologic',
      risk: 'moderate',
      statuses: [
        'Well-Controlled (Seizure-Free)',
        'Poorly Controlled / Recent Seizures'
      ],
      medications: [
        'Valproic Acid (Depakine)',
        'Carbamazepine (Tegretol)',
        'Phenytoin (Epanutin)',
        'Levetiracetam (Keppra)',
        'Lamotrigine'
      ],
      note: {
        summary: 'Seizures may be provoked by stress, bright dental lights, or missed medication doses; several anticonvulsants also affect platelets, liver enzymes, or gingival tissue.',
        risks: [
          'Intra-operative tonic-clonic seizure with risk of instrument aspiration or tongue/soft-tissue trauma.',
          'Increased bleeding tendency in patients on Valproic Acid (platelet dysfunction/thrombocytopenia).',
          'Drug-induced gingival hyperplasia in patients taking Phenytoin.'
        ],
        preOp: [
          'Verify the patient took their morning anticonvulsant dose, keep the chair light out of their eyes, and minimize stress.',
          'Order CBC (platelet count) before major oral surgery in patients on Valproic Acid or Carbamazepine.'
        ],
        anesthesia: 'Avoid excessive Lidocaine doses (CNS toxicity lowers seizure threshold) and aspirate carefully to prevent intravascular injection.',
        drugs: [
          'Avoid Metronidazole and Erythromycin/Clarithromycin with Carbamazepine (risk of severe Carbamazepine toxicity).',
          'Avoid Aspirin/NSAIDs with Valproic Acid (additive bleeding risk).'
        ],
        postOp: 'Keep loose gauze/instruments well secured and be prepared to clear the oral cavity and protect the airway if a seizure occurs.'
      }
    },
    {
      id: 'bisphosphonates',
      nameEn: 'Osteoporosis / Bisphosphonates (MRONJ Risk)',
      category: 'Musculoskeletal',
      risk: 'critical',
      statuses: [
        'Oral Bisphosphonates < 4 Years (Low Risk)',
        'Oral Bisphosphonates > 4 Years or + Steroids (Moderate Risk)',
        'IV Bisphosphonates / Denosumab for Malignancy (High MRONJ Risk!)'
      ],
      medications: [
        'Alendronate (Fosamax — Oral)',
        'Risedronate / Ibandronate (Oral)',
        'Zoledronic Acid (Zometa — IV)',
        'Denosumab (Prolia / Xgeva — Injection)',
        'Calcium & Vitamin D Only'
      ],
      note: {
        summary: 'Tooth extraction in patients receiving antiresorptive therapy (especially IV bisphosphonates or long-term oral use) carries a serious risk of Medication-Related Osteonecrosis of the Jaw (MRONJ).',
        risks: [
          'MRONJ: exposed, non-healing necrotic jawbone persisting > 8 weeks post-extraction with secondary infection and fistula.'
        ],
        preOp: [
          'In IV Zoledronic Acid or oncology Denosumab patients: AVOID extraction whenever possible (prefer root canal therapy + coronectomy) or refer to an OMFS specialist.',
          'In oral bisphosphonates > 4 years: consult prescribing physician regarding a possible drug holiday and obtain informed consent.'
        ],
        anesthesia: 'Minimize vasoconstrictor use around the surgical site if appropriate to preserve osseous blood supply.',
        drugs: [
          'Prescribe 0.12% Chlorhexidine mouthwash pre- and post-op, plus prophylactic antibiotics in high-risk cases.'
        ],
        postOp: 'Perform strictly atraumatic extraction, smooth all sharp bony edges (alveoloplasty), achieve tension-free primary closure with sutures, and follow up weekly until full mucosal healing.'
      }
    },
    {
      id: 'peptic_ulcer',
      nameEn: 'Peptic Ulcer / GERD / GI Disease',
      category: 'Gastrointestinal',
      risk: 'moderate',
      statuses: [
        'Active Peptic Ulcer / Gastritis',
        'History of Peptic Ulcer / GI Bleeding',
        'GERD / Gastroesophageal Reflux'
      ],
      medications: [
        'Omeprazole / Esomeprazole / Pantoprazole (PPIs)',
        'Famotidine (H2 Blocker)',
        'Antacids (Gaviscon)',
        'H. Pylori Eradication Regimen'
      ],
      note: {
        summary: 'The primary oral surgery precaution is strict avoidance of NSAIDs, Aspirin, and systemic corticosteroids to prevent acute GI hemorrhage or ulcer perforation.',
        risks: [
          'Acute gastric bleeding or ulcer exacerbation triggered by Ibuprofen, Diclofenac, Naproxen, or Aspirin.',
          'Acid reflux / aspiration risk if positioned completely supine in GERD.'
        ],
        preOp: [
          'Position the dental chair semi-upright for patients with active GERD.'
        ],
        anesthesia: 'Standard local anesthesia is completely safe.',
        drugs: [
          'Strictly AVOID Aspirin, NSAIDs (Ibuprofen, Diclofenac, Naproxen, Meloxicam), and oral steroids.',
          'Prescribe Paracetamol 500–1000 mg as the safe analgesic of choice, taken with light food.'
        ],
        postOp: 'Warn the patient not to self-medicate with over-the-counter NSAIDs (Ibuprofen/Voltaren) after extraction.'
      }
    },
    {
      id: 'pregnancy',
      nameEn: 'Pregnancy & Lactation',
      category: 'Obstetric',
      risk: 'moderate',
      statuses: [
        '1st Trimester (Defer Elective Extraction)',
        '2nd Trimester (Safest Period for Oral Surgery)',
        '3rd Trimester (Avoid Supine Position)',
        'Breastfeeding / Lactation'
      ],
      medications: [
        'Folic Acid / Prenatal Vitamins',
        'Iron / Calcium Supplements',
        'Low-Dose Aspirin / Enoxaparin (Clexane)',
        'Methyldopa / Labetalol (Gestational HTN)'
      ],
      note: {
        summary: 'The 2nd trimester (weeks 14–27) is the safest period for dental extractions; proper chair positioning and pregnancy-safe drugs (FDA Category B) are essential.',
        risks: [
          'Teratogenicity or spontaneous abortion risk from unsafe medications/stress in the 1st trimester.',
          'Supine Hypotensive Syndrome (compression of inferior vena cava) when lying flat in the 3rd trimester.'
        ],
        preOp: [
          'Defer elective extractions in the 1st and late 3rd trimesters; manage acute pain/infection at any time in consultation with the OB/GYN.',
          'Avoid radiographs unless strictly essential; if required, always use a Lead Apron and Thyroid Collar.',
          'In the 3rd trimester: position with a Left Lateral Tilt (place a pillow/wedge under the right hip).'
        ],
        anesthesia: 'Lidocaine 2% with 1:100,000 Epinephrine is the safest local anesthetic (FDA Category B); avoid Prilocaine, Mepivacaine, and Articaine where possible.',
        drugs: [
          'Safe analgesic: Paracetamol ONLY—strictly AVOID Aspirin and NSAIDs (especially in the 3rd trimester due to premature closure of ductus arteriosus).',
          'Safe antibiotics: Amoxicillin, Cephalexin, or Clindamycin (Category B)—strictly AVOID Tetracyclines/Doxycycline and 1st-trimester Metronidazole.'
        ],
        postOp: 'Keep visits brief and comfortable, ensure good hemostasis, and remind the patient not to take unprescribed painkillers.'
      }
    }
  ];

  const RISK_BADGE = {
    critical: { label: 'Critical Risk', cls: 'bg-rose-100 text-rose-800 border-rose-300' },
    high: { label: 'High Clinical Alert', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
    moderate: { label: 'Clinical Caution', cls: 'bg-sky-100 text-sky-900 border-sky-300' }
  };

  function ensureModal() {
    let modal = document.getElementById('mhe-clinical-note-modal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'mhe-clinical-note-modal';
    modal.className = 'fixed inset-0 z-[9999] hidden items-center justify-center bg-slate-900/65 backdrop-blur-sm p-3 sm:p-5 no-print font-latin';
    modal.setAttribute('dir', 'ltr');
    modal.innerHTML = `
      <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden text-left">
        <div class="bg-gradient-to-r from-[#0f2d59] to-[#0b6e4f] text-white px-4 py-3 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-[11px] font-bold text-emerald-200 uppercase tracking-wide">Oral &amp; Maxillofacial Surgery Clinical Interaction Note</div>
            <h3 id="mhe-modal-title" class="text-sm sm:text-base font-extrabold truncate">Clinical Precautions</h3>
          </div>
          <button type="button" id="mhe-modal-close" class="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center text-white font-bold text-lg shrink-0" aria-label="Close">×</button>
        </div>
        <div id="mhe-modal-tabs" class="hidden flex-wrap gap-1.5 px-4 py-2 bg-slate-100 border-b border-slate-200"></div>
        <div id="mhe-modal-body" class="p-4 overflow-y-auto space-y-3 text-xs sm:text-sm text-slate-800 leading-relaxed"></div>
        <div class="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
          <span class="text-[11px] text-slate-500 font-semibold">Clinical Teaching Reference — Always confirm with your Oral Surgery Supervisor</span>
          <button type="button" id="mhe-modal-ok" class="px-4 py-1.5 rounded-lg bg-[#0f2d59] hover:bg-slate-800 text-white text-xs font-bold">Understood • Close</button>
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
          <div class="font-extrabold text-sm">${cond.nameEn} <span class="text-xs font-semibold opacity-75">(${cond.category})</span></div>
          ${stateItem?.status ? `<div class="text-[11px] font-bold mt-0.5">Selected Status: ${stateItem.status}</div>` : ''}
          ${medsList.length ? `<div class="text-[11px] mt-0.5"><strong>Patient Medications:</strong> ${medsList.join(' • ')}</div>` : ''}
        </div>
        <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white/80 border">${rb.label}</span>
      </div>

      <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-semibold text-xs sm:text-sm">
        💡 <strong>Clinical Summary:</strong> ${cond.note.summary}
      </div>

      <div class="p-3 rounded-xl bg-rose-50/70 border border-rose-200 space-y-1">
        <div class="font-extrabold text-rose-900 text-xs sm:text-sm">⚠️ Potential Oral Surgery Risks &amp; Complications:</div>
        <ul class="list-disc pl-5 space-y-1 text-slate-800 text-xs">
          ${cond.note.risks.map((r) => `<li>${r}</li>`).join('')}
        </ul>
      </div>

      <div class="p-3 rounded-xl bg-sky-50/70 border border-sky-200 space-y-1">
        <div class="font-extrabold text-sky-900 text-xs sm:text-sm">🔬 Pre-Operative Assessment &amp; Required Investigations:</div>
        <ul class="list-disc pl-5 space-y-1 text-slate-800 text-xs">
          ${cond.note.preOp.map((p) => `<li>${p}</li>`).join('')}
        </ul>
      </div>

      <div class="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200">
        <div class="font-extrabold text-indigo-900 text-xs sm:text-sm mb-1">💉 Local Anesthesia Protocol:</div>
        <p class="text-slate-800 text-xs">${cond.note.anesthesia}</p>
      </div>

      <div class="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
        <div class="font-extrabold text-emerald-900 text-xs sm:text-sm">💊 Drug Interactions, Prescriptions &amp; Contraindications:</div>
        <ul class="list-disc pl-5 space-y-1 text-slate-800 text-xs">
          ${cond.note.drugs.map((d) => `<li>${d}</li>`).join('')}
        </ul>
      </div>

      <div class="p-3 rounded-xl bg-slate-100 border border-slate-300">
        <div class="font-extrabold text-slate-900 text-xs sm:text-sm mb-1">🏥 Intra-Operative &amp; Post-Operative Management:</div>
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
        ? `Oral Surgery Interactions (${selectedConds.length} Conditions) — ${activeCond.nameEn}`
        : `Oral Surgery Interactions — ${activeCond.nameEn}`;

      if (selectedConds.length > 1) {
        tabsEl.classList.remove('hidden');
        tabsEl.classList.add('flex');
        tabsEl.innerHTML = selectedConds.map((c) => {
          const isAct = c.id === activeCond.id;
          return `<button type="button" data-tab-id="${c.id}" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${isAct ? 'bg-[#0f2d59] text-white border-[#0f2d59]' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}">${c.nameEn}</button>`;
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

    const state = {};
    let dropdownOpen = false;
    let searchTerm = '';

    function getSelectedIds() {
      return Object.keys(state);
    }

    function syncExternal() {
      const ids = getSelectedIds();
      if (options.countBadgeId) {
        const b = document.getElementById(options.countBadgeId);
        if (b) {
          b.textContent = ids.length
            ? `${ids.length} Systemic ${ids.length === 1 ? 'Condition' : 'Conditions'} Selected`
            : 'Medically Fit (No Systemic Disease)';
        }
      }
      if (options.syncNotesInputId) {
        const el = document.getElementById(options.syncNotesInputId);
        if (el) {
          if (!ids.length) {
            el.value = 'Medically Fit — No systemic disease or current medications reported.';
          } else {
            el.value = ids.map((id) => {
              const c = CONDITIONS.find((x) => x.id === id);
              const s = state[id];
              const meds = [...(s.meds || []), s.customMed].filter(Boolean).join(', ') || 'No meds specified';
              return `${c.nameEn} [${s.status}] — Meds: ${meds}`;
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
          customMed: '',
          editing: true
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
        return c.nameEn.toLowerCase().includes(q) || c.category.toLowerCase().includes(q);
      });

      root.innerHTML = `
        <div class="space-y-2 text-xs font-latin text-left" dir="ltr">
          <!-- Top Multi-Select Bar (Screen) -->
          <div class="flex flex-wrap items-center justify-between gap-2 bg-white p-2 rounded-lg border border-slate-300 no-print">
            <div class="relative flex-1 min-w-[220px]">
              <button type="button" class="mhe-toggle-dd w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border-2 ${selectedIds.length ? 'border-rose-400 bg-rose-50/60 text-rose-900' : 'border-slate-300 bg-slate-50 text-slate-800'} font-bold text-xs hover:border-[#0f2d59] transition text-left">
                <span class="truncate">
                  ${selectedIds.length
                    ? `🩺 Selected Conditions (${selectedIds.length}): ${selectedIds.map((id) => CONDITIONS.find((c) => c.id === id)?.nameEn).join(' + ')}`
                    : '📋 Click to Select Systemic Diseases (Multiple Selection Allowed)...'}
                </span>
                <span class="shrink-0 text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-white border border-slate-300">${dropdownOpen ? '▲ Close' : '▼ Select'}</span>
              </button>

              <!-- Multi-Checkbox Dropdown Panel -->
              <div class="mhe-dd-panel ${dropdownOpen ? '' : 'hidden'} mt-1.5 p-2 bg-white border-2 border-[#0f2d59] rounded-xl shadow-xl space-y-2">
                <div class="flex items-center gap-1.5">
                  <input type="text" class="mhe-search flex-1 px-2.5 py-1 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0f2d59]" placeholder="🔍 Search condition (e.g., Diabetes, Hypertension, Bleeding, Cardiac, Asthma...)" value="${searchTerm.replace(/"/g, '&quot;')}">
                  <button type="button" class="mhe-close-dd px-2.5 py-1 rounded-lg bg-[#0f2d59] text-white text-[11px] font-bold">Done ✓</button>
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
                            <span class="block font-bold text-slate-900 text-[11px] truncate">${c.nameEn}</span>
                            <span class="block text-[10px] text-slate-500 truncate">${c.category}</span>
                          </span>
                        </span>
                        <span class="px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0 ${rb.cls}">${c.risk === 'critical' ? 'Critical' : c.risk === 'high' ? 'High' : 'Caution'}</span>
                      </label>
                    `;
                  }).join('')}
                </div>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-1.5 shrink-0">
              <button type="button" class="mhe-fit-btn px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${!selectedIds.length ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50'}">
                ✅ Medically Fit (No Disease)
              </button>
              ${selectedIds.length ? `
                <button type="button" class="mhe-open-all-notes px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold bg-amber-500 hover:bg-amber-600 text-white shadow-sm flex items-center gap-1">
                  📖 Read Oral Surgery Notes (${selectedIds.length})
                </button>
              ` : ''}
            </div>
          </div>

          <!-- Medically Fit Status Banner -->
          ${!selectedIds.length ? `
            <div class="p-2 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 flex flex-wrap items-center justify-between gap-2">
              <span class="font-bold text-[11px]">✅ Status: Medically Fit — No Systemic Disease / No Current Medications</span>
              <span class="text-[10px] text-emerald-700 font-semibold no-print">Select one or more conditions above to record medications &amp; view Oral Surgery interaction notes</span>
            </div>
          ` : `
            <!-- Selected Diseases Cards with Medications & Clickable Oral Surgery Notes -->
            <div class="space-y-2">
              ${selectedIds.map((id) => {
                const c = CONDITIONS.find((x) => x.id === id);
                const s = state[id];
                const rb = RISK_BADGE[c.risk] || RISK_BADGE.moderate;
                const chosenMeds = [...(s.meds || []), s.customMed].filter(Boolean);
                const isEditing = s.editing !== false;
                return `
                  <div class="bg-white rounded-xl border-2 ${isEditing ? 'border-[#0f2d59]' : 'border-slate-300'} p-2.5 space-y-2 shadow-sm">
                    <div class="flex flex-wrap items-center justify-between gap-2 ${isEditing ? 'pb-1.5 border-b border-slate-200' : ''}">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${rb.cls}">${c.nameEn} • ${rb.label}</span>
                        ${!isEditing ? `<span class="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-300 text-slate-800 text-[10px] font-bold">${s.status}</span>` : ''}
                      </div>
                      <div class="flex items-center gap-1.5 no-print">
                        ${isEditing ? `
                          <button type="button" class="mhe-done-card-btn px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold shadow-sm" data-id="${c.id}">
                            Done ✓
                          </button>
                        ` : `
                          <button type="button" class="mhe-edit-card-btn px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-[10px] font-bold" data-id="${c.id}">
                            ✏️ Edit
                          </button>
                        `}
                        <button type="button" class="mhe-note-btn px-2.5 py-1 rounded-lg bg-[#0f2d59] hover:bg-sky-900 text-white text-[11px] font-bold flex items-center gap-1 shadow-sm" data-id="${c.id}">
                          📖 Oral Surgery Clinical Note
                        </button>
                        <button type="button" class="mhe-remove-btn w-6 h-6 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs flex items-center justify-center" data-id="${c.id}" title="Remove condition">×</button>
                      </div>
                    </div>

                    ${!isEditing ? `
                      <!-- Compact Summary View (Only Disease + Status + Selected Medications) -->
                      <div class="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                        <span class="font-bold text-slate-600">💊 Medications:</span>
                        ${chosenMeds.length
                          ? chosenMeds.map((med) => `<span class="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">${med}</span>`).join('')
                          : `<span class="text-slate-400 italic text-[10px]">No medications selected</span>`
                        }
                      </div>
                    ` : `
                      <div class="grid grid-cols-1 md:grid-cols-12 gap-2 items-start">
                        <!-- Disease Status Dropdown -->
                        <div class="md:col-span-4">
                          <label class="block text-[10px] font-bold text-slate-600 mb-0.5">Disease Status / Control:</label>
                          <select class="mhe-status-sel w-full p-1 bg-slate-50 border border-slate-300 rounded text-[11px] font-semibold text-slate-900" data-id="${c.id}">
                            ${c.statuses.map((st) => `<option ${st === s.status ? 'selected' : ''}>${st}</option>`).join('')}
                          </select>
                        </div>

                        <!-- Per-Disease Medications Multi-Select Checkboxes -->
                        <div class="md:col-span-8">
                          <div class="flex items-center justify-between gap-2 mb-1">
                            <label class="block text-[10px] font-bold text-slate-600">💊 Current Medications Taken for This Condition:</label>
                          </div>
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
                          <div class="flex items-center gap-1.5">
                            <input type="text" class="mhe-custom-med flex-1 px-2 py-1 rounded border border-slate-300 bg-slate-50 text-[11px]" data-id="${c.id}" placeholder="Other drugs / dosage (e.g., Metformin 500mg BID, Insulin 20 IU)..." value="${(s.customMed || '').replace(/"/g, '&quot;')}">
                            <button type="button" class="mhe-done-card-btn px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold shrink-0 no-print" data-id="${c.id}">Done ✓</button>
                          </div>
                        </div>
                      </div>

                      <!-- Quick Clinical Preview Note Strip (Clickable) -->
                      <div class="mhe-note-btn cursor-pointer p-1.5 px-2.5 rounded-lg bg-amber-50 hover:bg-amber-100/80 border border-amber-200 text-amber-950 text-[11px] flex items-center justify-between gap-2 transition" data-id="${c.id}">
                        <span>⚠️ <strong>Oral Surgery Alert:</strong> ${c.note.summary}</span>
                        <span class="shrink-0 font-extrabold text-[#0f2d59] underline no-print">Read Full Note →</span>
                      </div>
                    `}
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      `;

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
      root.querySelectorAll('.mhe-done-card-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (state[btn.dataset.id]) {
            state[btn.dataset.id].editing = false;
            render();
            syncExternal();
          }
        });
      });
      root.querySelectorAll('.mhe-edit-card-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (state[btn.dataset.id]) {
            state[btn.dataset.id].editing = true;
            render();
          }
        });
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
