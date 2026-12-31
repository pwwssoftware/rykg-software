// Admission criteria block, shown at the top of the Admissions page
const items=(tag,list)=>`<${tag}>${list.map(x=>`<li>${x}</li>`).join('')}</${tag}>`;
const box=(title,body,open='')=>`<details ${open}><summary>${title}</summary>${body}</details>`;
const group=(n,s)=>`<div class="study-group"><strong>${n}</strong><p>${s}</p></div>`;
const card=(cls,icon,label,title,desc,body,note)=>`<div class="admission-card ${cls}"><div class="card-icon">${icon}</div><span class="card-label">${label}</span><h3>${title}</h3><p class="card-desc">${desc}</p><div class="criteria-content">${body}</div><div class="fee-note">${note}</div></div>`;

const workers=box('Eligibility Criteria',items('ol',[
'Applicant must be the child of a worker employed in an industrial or commercial establishment.',
'The employer/establishment must regularly contribute to Education Cess / Workers Welfare Fund.',
'The worker must possess a valid Social Security or EOBI Registration Card.',
'Proof of employment and verification from the concerned establishment must be provided.',
'The applicant must meet the academic and age requirements for the relevant class.',
'Admission is subject to document verification and approval by the Admission Committee.']),'open')
+box('Required Documents',items('ol',[
'Two recent passport-size photographs of the student.',
'Two attested copies of Matriculation Result Card / Certificate.',
'Attested copy of worker’s Computerized CNIC.',
'Attested copy of student’s NADRA B-Form.',
'Attested copy of valid Social Security / EOBI Registration Card.',
'Employment Certificate issued by the employer.',
'Attested copy of establishment’s registration certificate under the Factories Act, issued by the District Labour Office.',
'Proof/details of Education Cess / Workers Welfare Fund contributions.',
'Affidavit on stamp paper as prescribed in the admission form.']))
+box('Rules &amp; Regulations',items('ul',[
'Wearing the prescribed school uniform is compulsory.',
'Students must follow all school rules and regulations.',
'Absence for one week without information may result in cancellation of admission.']));

const privates=box('Eligibility Criteria',items('ol',[
'Applicant must have passed Matriculation from a recognized Board.',
'Both Regular and Private Matriculation candidates are eligible to apply.',
'Matric Roll Number, Result Year, Total Marks and Obtained Marks must be provided.',
'Applicants must meet the academic and age requirements for the relevant class.',
'Admission is subject to seat availability and approval by the Admission Committee.',
'All required documents must be submitted with the admission form.']),'open')
+box('Available Study Groups',group('F.Sc. Pre-Medical','Biology, Physics &amp; Chemistry')+group('F.Sc. Pre-Engineering','Mathematics, Physics &amp; Chemistry')+group('General Science','Psychology, Education &amp; Computer'))
+box('Required Documents',items('ol',[
'Two recent passport-size photographs of the student.',
'Two attested copies of Matriculation Result Card / Certificate.',
'Attested copy of father’s/mother’s/guardian’s Computerized CNIC.',
'Attested copy of student’s NADRA B-Form.']))
+box('Important Instructions',items('ul',[
'All personal and academic information must be accurate.',
'Documents will be verified before admission.',
'Admission requires approval by the Admission Committee.',
'Students must follow institutional rules and regulations.']));

export default `<style>
.admission-section{padding:56px 20px;background:#f5f8fc}
.admission-heading{text-align:center;margin-bottom:36px}
.admission-heading h2{font-size:clamp(28px,4vw,40px);margin:15px 0 8px}.admission-heading h2::after{margin:10px auto 0}
.admission-tag{display:inline-block;background:#0b1f4d;color:#ffe9a3;padding:7px 16px;border-radius:30px;font-size:13px;font-weight:600}
.admission-grid{max-width:1150px;margin:auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:28px;align-items:start}
.admission-card{--c:#16a34a;--t:#ecfdf5;--d:#15803d;background:#fff;border-radius:20px;padding:30px;border:1px solid #e5eaf1;border-top:5px solid var(--c);box-shadow:0 12px 35px #0f172a12}
.private-card{--c:#2563eb;--t:#eff6ff;--d:#1d4ed8}
.card-icon{font-size:36px}.card-label{font-size:12px;font-weight:800;color:var(--d)}
.admission-card h3{font-size:25px;margin:10px 0}.card-desc{color:#586178;font-size:14px}
.criteria-content details{border:1px solid #e5eaf1;border-radius:11px;margin-bottom:12px;overflow:hidden}
.criteria-content summary{padding:14px 17px;cursor:pointer;font-weight:700;background:#f8fafc;font-size:14px}.criteria-content summary::marker{color:var(--c)}
.criteria-content ol,.criteria-content ul{padding:12px 20px 12px 38px;margin:0}.criteria-content li{font-size:13.5px;margin:6px 0}
.study-group{padding:10px 17px;border-top:1px solid #edf0f5;font-size:14px}.study-group p{color:#586178;margin:2px 0 0;font-size:13px}
.fee-note{margin-top:22px;background:var(--t);color:var(--d);border-radius:10px;padding:15px;font-size:13px;font-weight:700}
@media(max-width:750px){.admission-grid{grid-template-columns:1fr}.admission-section{padding:36px 14px}.admission-card{padding:22px}}
</style>
<section class="admission-section"><div class="admission-heading"><span class="admission-tag">First Year Admissions 2026–27</span><h2>First Year (Class XI) Admission Criteria</h2><p>Workers Welfare Higher Secondary School, Rahim Yar Khan</p></div><div class="admission-grid">
${card('workers-card','🎓','FREE EDUCATION','Workers’ Children','Admission facility for eligible children of workers employed in registered industrial and commercial establishments.',workers,'✓ Free Education Facility for Eligible Workers’ Children')}
${card('private-card','📚','PRIVATE ADMISSION','Private Students','Admission opportunity for eligible students seeking Intermediate education as private students.',privates,'Admission as per the approved Private Students Fee Structure.')}
</div></section>`;
