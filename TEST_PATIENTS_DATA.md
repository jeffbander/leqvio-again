# Test Patients for LEQVIO Pipeline Testing

This document contains realistic test patient data for NYC-based CAD patients who may need LEQVIO. Use this data to test the complete pipeline: patient creation, prior authorization, AIGENTS triggering, and results.

---

## Test Patients

### Patient 1: Commercial Insurance (UnitedHealthcare)
**Clinical Profile:** 58-year-old male, ASCVD with high LDL despite statin therapy

| Field | Value |
|-------|-------|
| First Name | Michael |
| Last Name | Rodriguez |
| Date of Birth | 03/15/1966 |
| Phone | (212) 555-0147 |
| Email | m.rodriguez.test@example.com |
| Address | 425 East 61st Street, Apt 12B, New York, NY 10065 |
| MRN | MRN-TEST-001 |
| Campus | Mount Sinai East |
| Ordering MD | Dr. Sarah Chen |
| Diagnosis | ASCVD - Atherosclerotic Cardiovascular Disease |

**Primary Insurance:**
| Field | Value |
|-------|-------|
| Insurance | UnitedHealthcare |
| Plan | UHC Choice Plus POS |
| Member ID | U12345678901 |
| Group ID | 80840 |

**Secondary Insurance:** None

**Clinical Notes:**
- LDL: 142 mg/dL (on max atorvastatin 80mg + ezetimibe 10mg)
- History: MI in 2019, PCI with 2 stents to LAD
- Current meds: Atorvastatin 80mg, Ezetimibe 10mg, Aspirin 81mg, Metoprolol 50mg
- Prior auth needed for LEQVIO

---

### Patient 2: Medicare Advantage (Aetna Medicare)
**Clinical Profile:** 72-year-old female, heterozygous familial hypercholesterolemia

| Field | Value |
|-------|-------|
| First Name | Dorothy |
| Last Name | Washington |
| Date of Birth | 08/22/1952 |
| Phone | (718) 555-0293 |
| Email | d.washington.test@example.com |
| Address | 1847 Grand Concourse, Apt 5F, Bronx, NY 10453 |
| MRN | MRN-TEST-002 |
| Campus | Mount Sinai Morningside |
| Ordering MD | Dr. James Miller |
| Diagnosis | HeFH - Heterozygous Familial Hypercholesterolemia |

**Primary Insurance:**
| Field | Value |
|-------|-------|
| Insurance | Aetna Medicare Advantage |
| Plan | Aetna Medicare Eagle PPO |
| Member ID | ATN987654321H |
| Group ID | MEDADV2024 |

**Secondary Insurance:**
| Field | Value |
|-------|-------|
| Insurance | AARP Supplemental |
| Plan | Plan F |
| Member ID | AARP445566778 |
| Group ID | SUPPF |

**Clinical Notes:**
- LDL: 178 mg/dL (on rosuvastatin 40mg + ezetimibe)
- Family history: Father died of MI at age 52, brother has FH
- Statin intolerant to atorvastatin (myalgias)
- HeFH confirmed by genetic testing

---

### Patient 3: Medicaid (Healthfirst)
**Clinical Profile:** 45-year-old male, recurrent MI with very high cardiovascular risk

| Field | Value |
|-------|-------|
| First Name | Juan |
| Last Name | Martinez |
| Date of Birth | 11/03/1979 |
| Phone | (347) 555-0184 |
| Email | j.martinez.test@example.com |
| Address | 2150 Amsterdam Avenue, Apt 3C, New York, NY 10032 |
| MRN | MRN-TEST-003 |
| Campus | Mount Sinai West |
| Ordering MD | Dr. Patricia Williams |
| Diagnosis | ASCVD - Recurrent MI with elevated Lp(a) |

**Primary Insurance:**
| Field | Value |
|-------|-------|
| Insurance | Healthfirst |
| Plan | Healthfirst Essential Plan |
| Member ID | HF11223344556 |
| Group ID | NYEP2024 |

**Secondary Insurance:** None

**Clinical Notes:**
- LDL: 125 mg/dL (on max statin therapy)
- Lp(a): 180 nmol/L (elevated)
- History: MI 2021, repeat MI 2023, CABG x3
- Diabetes Type 2, A1c 7.8%
- High priority for PCSK9 inhibitor

---

### Patient 4: Empire Blue Cross Blue Shield
**Clinical Profile:** 63-year-old female, statin-intolerant with ASCVD

| Field | Value |
|-------|-------|
| First Name | Barbara |
| Last Name | O'Brien |
| Date of Birth | 05/28/1961 |
| Phone | (516) 555-0392 |
| Email | b.obrien.test@example.com |
| Address | 88-12 Queens Boulevard, Suite 401, Elmhurst, NY 11373 |
| MRN | MRN-TEST-004 |
| Campus | Mount Sinai Queens |
| Ordering MD | Dr. Robert Kim |
| Diagnosis | ASCVD - Statin Intolerant |

**Primary Insurance:**
| Field | Value |
|-------|-------|
| Insurance | Empire BlueCross BlueShield |
| Plan | Empire PPO Select |
| Member ID | XYZ998877665 |
| Group ID | NYC-EMP-2024 |

**Secondary Insurance:**
| Field | Value |
|-------|-------|
| Insurance | Oxford Health |
| Plan | Liberty Network |
| Member ID | OXF112233445 |
| Group ID | LIBERTY |

**Clinical Notes:**
- LDL: 156 mg/dL (unable to tolerate any statin)
- Tried: atorvastatin, rosuvastatin, pravastatin (all caused severe myalgias/CPK elevation)
- Currently on ezetimibe 10mg only
- History: Stroke 2020, carotid endarterectomy
- Needs alternative LDL-lowering therapy

---

### Patient 5: Cigna Commercial
**Clinical Profile:** 51-year-old male, post-CABG with suboptimal LDL control

| Field | Value |
|-------|-------|
| First Name | David |
| Last Name | Kim |
| Date of Birth | 12/10/1973 |
| Phone | (917) 555-0461 |
| Email | d.kim.test@example.com |
| Address | 350 West 42nd Street, Apt 28E, New York, NY 10036 |
| MRN | MRN-TEST-005 |
| Campus | Mount Sinai Hospital |
| Ordering MD | Dr. Emily Johnson |
| Diagnosis | ASCVD - Post-CABG |

**Primary Insurance:**
| Field | Value |
|-------|-------|
| Insurance | Cigna |
| Plan | Cigna Open Access Plus |
| Member ID | CGN556677889 |
| Group ID | 3342876 |

**Secondary Insurance:** None

**Clinical Notes:**
- LDL: 138 mg/dL (on rosuvastatin 40mg + ezetimibe)
- CABG x4 in 2022
- Recurrent angina, positive stress test 2024
- A1c: 6.9% (prediabetes)
- Goal LDL <70, currently not at goal

---

## JSON Format for API Testing

Use these JSON payloads to test patient creation via the API:

### Patient 1 (UnitedHealthcare)
```json
{
  "firstName": "Michael",
  "lastName": "Rodriguez",
  "dateOfBirth": "03/15/1966",
  "phone": "(212) 555-0147",
  "email": "m.rodriguez.test@example.com",
  "address": "425 East 61st Street, Apt 12B, New York, NY 10065",
  "mrn": "MRN-TEST-001",
  "campus": "Mount Sinai East",
  "orderingMD": "Dr. Sarah Chen",
  "diagnosis": "ASCVD",
  "status": "Pending Auth",
  "primaryInsurance": "UnitedHealthcare",
  "primaryPlan": "UHC Choice Plus POS",
  "primaryInsuranceNumber": "U12345678901",
  "primaryGroupId": "80840",
  "notes": "LDL: 142 mg/dL on max atorvastatin 80mg + ezetimibe 10mg. History: MI in 2019, PCI with 2 stents to LAD. Prior auth needed for LEQVIO."
}
```

### Patient 2 (Aetna Medicare)
```json
{
  "firstName": "Dorothy",
  "lastName": "Washington",
  "dateOfBirth": "08/22/1952",
  "phone": "(718) 555-0293",
  "email": "d.washington.test@example.com",
  "address": "1847 Grand Concourse, Apt 5F, Bronx, NY 10453",
  "mrn": "MRN-TEST-002",
  "campus": "Mount Sinai Morningside",
  "orderingMD": "Dr. James Miller",
  "diagnosis": "HeFH",
  "status": "Pending Auth",
  "primaryInsurance": "Aetna Medicare Advantage",
  "primaryPlan": "Aetna Medicare Eagle PPO",
  "primaryInsuranceNumber": "ATN987654321H",
  "primaryGroupId": "MEDADV2024",
  "secondaryInsurance": "AARP Supplemental",
  "secondaryPlan": "Plan F",
  "secondaryInsuranceNumber": "AARP445566778",
  "secondaryGroupId": "SUPPF",
  "notes": "LDL: 178 mg/dL on rosuvastatin 40mg + ezetimibe. HeFH confirmed by genetic testing. Statin intolerant to atorvastatin."
}
```

### Patient 3 (Medicaid - Healthfirst)
```json
{
  "firstName": "Juan",
  "lastName": "Martinez",
  "dateOfBirth": "11/03/1979",
  "phone": "(347) 555-0184",
  "email": "j.martinez.test@example.com",
  "address": "2150 Amsterdam Avenue, Apt 3C, New York, NY 10032",
  "mrn": "MRN-TEST-003",
  "campus": "Mount Sinai West",
  "orderingMD": "Dr. Patricia Williams",
  "diagnosis": "ASCVD - Recurrent MI with elevated Lp(a)",
  "status": "Pending Auth",
  "primaryInsurance": "Healthfirst",
  "primaryPlan": "Healthfirst Essential Plan",
  "primaryInsuranceNumber": "HF11223344556",
  "primaryGroupId": "NYEP2024",
  "notes": "LDL: 125 mg/dL on max statin. Lp(a): 180 nmol/L. History: MI 2021, repeat MI 2023, CABG x3. Diabetes Type 2, A1c 7.8%. High priority for PCSK9i."
}
```

### Patient 4 (Empire BCBS)
```json
{
  "firstName": "Barbara",
  "lastName": "O'Brien",
  "dateOfBirth": "05/28/1961",
  "phone": "(516) 555-0392",
  "email": "b.obrien.test@example.com",
  "address": "88-12 Queens Boulevard, Suite 401, Elmhurst, NY 11373",
  "mrn": "MRN-TEST-004",
  "campus": "Mount Sinai Queens",
  "orderingMD": "Dr. Robert Kim",
  "diagnosis": "ASCVD - Statin Intolerant",
  "status": "Pending Auth",
  "primaryInsurance": "Empire BlueCross BlueShield",
  "primaryPlan": "Empire PPO Select",
  "primaryInsuranceNumber": "XYZ998877665",
  "primaryGroupId": "NYC-EMP-2024",
  "secondaryInsurance": "Oxford Health",
  "secondaryPlan": "Liberty Network",
  "secondaryInsuranceNumber": "OXF112233445",
  "secondaryGroupId": "LIBERTY",
  "notes": "LDL: 156 mg/dL. Unable to tolerate any statin (severe myalgias/CPK elevation). On ezetimibe 10mg only. History: Stroke 2020, carotid endarterectomy."
}
```

### Patient 5 (Cigna)
```json
{
  "firstName": "David",
  "lastName": "Kim",
  "dateOfBirth": "12/10/1973",
  "phone": "(917) 555-0461",
  "email": "d.kim.test@example.com",
  "address": "350 West 42nd Street, Apt 28E, New York, NY 10036",
  "mrn": "MRN-TEST-005",
  "campus": "Mount Sinai Hospital",
  "orderingMD": "Dr. Emily Johnson",
  "diagnosis": "ASCVD - Post-CABG",
  "status": "Pending Auth",
  "primaryInsurance": "Cigna",
  "primaryPlan": "Cigna Open Access Plus",
  "primaryInsuranceNumber": "CGN556677889",
  "primaryGroupId": "3342876",
  "notes": "LDL: 138 mg/dL on rosuvastatin 40mg + ezetimibe. CABG x4 in 2022. Recurrent angina, positive stress test 2024. Goal LDL <70."
}
```

---

## Testing Workflow

### Step 1: Add Test Patients
1. Log into the app
2. Navigate to Patient List
3. Click "Add Patient" 
4. Enter data from one of the test patients above
5. Save the patient

### Step 2: Trigger Prior Authorization Analysis
1. Open the patient detail page
2. Click "Run PA Analysis" or "Trigger AIGENTS"
3. The system sends patient data to AIGENTS for prior auth analysis
4. Wait for webhook response (usually 30-60 seconds)

### Step 3: Verify Results
1. Check the automation logs for the AIGENTS response
2. Verify the patient's auth status is updated
3. Review the approval likelihood assessment
4. Check for any documentation gaps identified

### Expected AIGENTS Response Fields:
- `approval_likelihood`: HIGH/MEDIUM/LOW
- `criteria_assessment`: Which criteria are met/not met
- `documentation_gaps`: Missing documents or information
- `recommendations`: Suggested next steps

---

## Insurance Payer Information (For Reference)

| Payer | PA Phone | PA Fax | Portal |
|-------|----------|--------|--------|
| UnitedHealthcare | 1-800-711-4555 | 1-800-527-0531 | uhcprovider.com |
| Aetna | 1-800-624-0756 | 1-860-975-1007 | aetna.com/providers |
| Healthfirst | 1-888-801-1660 | 1-212-801-6040 | healthfirst.org |
| Empire BCBS | 1-800-553-9603 | 1-800-329-2732 | empireblue.com |
| Cigna | 1-800-768-4695 | 1-855-782-2416 | cignaforhcp.com |

---

## Common ICD-10 Codes for LEQVIO

| Code | Description |
|------|-------------|
| I25.10 | ASCVD of native coronary artery without angina |
| I25.110 | ASCVD of native coronary artery with unstable angina |
| E78.01 | Familial hypercholesterolemia |
| E78.00 | Pure hypercholesterolemia, unspecified |
| Z87.74 | Personal history of MI |
| Z95.1 | Presence of CABG |
| Z95.5 | Presence of coronary angioplasty/stent |

---

## Notes

- All patient data is fictional and for testing purposes only
- Phone numbers use 555 exchange (reserved for testing)
- Email addresses use example.com domain
- Insurance member IDs are fake but follow realistic formats
- MRN numbers are prefixed with "MRN-TEST-" for easy identification
