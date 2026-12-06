import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  assignmentDocId,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { DEFAULT_EVENT_CONFIG } from '../types/pems';

/**
 * Seeds a realistic, complete Loyola College M.Sc. & B.Sc. Data Science
 * Capstone Evaluation 2026 dataset via explicit admin action only.
 * Never invoked automatically on mount.
 */
export async function seedCapstoneDataset(actorEmail: string, actorName: string): Promise<void> {
  const batch = writeBatch(db);
  const now = serverTimestamp();

  // 1. Event Config
  batch.set(doc(db, 'eventConfig', 'default'), {
    ...DEFAULT_EVENT_CONFIG,
    seeded: true,
    updatedAt: now,
  });

  // 2. Announcements
  const announcements = [
    {
      id: 'ann_panel_b_deadline',
      title: 'Submission Deadline for Panel B',
      body: 'All Panel B judges must finalize and lock submitted evaluations by 16:00 IST today prior to consolidated grade moderation.',
      severity: 'warning',
      audience: 'all',
      active: true,
      postedBy: actorName,
    },
    {
      id: 'ann_repo_verified',
      title: 'Slide Deck & Repository Verification',
      body: 'All registered project PPT attachments and reproducible notebook links have been verified and are accessible inside the Judge Evaluation Portal.',
      severity: 'info',
      audience: 'all',
      active: true,
      postedBy: actorName,
    },
  ];
  for (const a of announcements) {
    batch.set(doc(db, 'announcements', a.id), {
      title: a.title,
      body: a.body,
      severity: a.severity,
      audience: a.audience,
      active: a.active,
      postedBy: a.postedBy,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 3. Dynamic Evaluation Criteria (6 criteria summing to 100 marks, matching Master Brief)
  const criteria = [
    {
      id: 'crit_problem',
      name: 'Problem Identification',
      description: 'Clarity of problem statement, literature grounding, and relevance to real-world data science challenges.',
      guidance: 'Award 8–10 for sharply scoped objectives backed by domain datasets and measurable hypotheses.',
      category: 'Research',
      maxMarks: 10,
      order: 1,
      active: true,
    },
    {
      id: 'crit_innovation',
      name: 'Innovation & Novelty',
      description: 'Originality of modeling approach, feature engineering, or cross-domain synthesis.',
      guidance: 'Award 12–15 when candidates advance beyond baseline pipelines with thoughtful experimentation.',
      category: 'Research',
      maxMarks: 15,
      order: 2,
      active: true,
    },
    {
      id: 'crit_technical',
      name: 'Technical Implementation',
      description: 'Code reproducibility, pipeline architecture, statistical rigor, validation strategy, and ablation studies.',
      guidance: 'Verify train/validation leakage safeguards, metric selection, and clean software engineering.',
      category: 'Engineering',
      maxMarks: 20,
      order: 3,
      active: true,
    },
    {
      id: 'crit_presentation',
      name: 'Presentation & Viva',
      description: 'Structured narrative, clarity of visualisations, time discipline, and defense during Q&A.',
      guidance: 'Assess how confidently each member explains assumptions, failure cases, and design trade-offs.',
      category: 'Communication',
      maxMarks: 15,
      order: 4,
      active: true,
    },
    {
      id: 'crit_application',
      name: 'Practical Application',
      description: 'Deployment readiness, scalability, latency/cost awareness, and social or industry utility.',
      guidance: 'Consider real-world feasibility, data governance, ethics, and end-user usability.',
      category: 'Impact',
      maxMarks: 20,
      order: 5,
      active: true,
    },
    {
      id: 'crit_overall',
      name: 'Overall Quality & Report',
      description: 'Documentation completeness, citation accuracy, reproducibility guide, and polish.',
      guidance: 'Check dissertation formatting, confusion matrices/error tables, and executive summary clarity.',
      category: 'Synthesis',
      maxMarks: 20,
      order: 6,
      active: true,
    },
  ];
  for (const c of criteria) {
    batch.set(doc(db, 'criteria', c.id), {
      name: c.name,
      description: c.description,
      guidance: c.guidance,
      category: c.category,
      maxMarks: c.maxMarks,
      order: c.order,
      active: c.active,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 4. Five Initial Judges (supports adding unlimited more in Judge Directory)
  const judges = [
    {
      id: 'judge_priya',
      name: 'Dr. Priya Sundaram',
      initials: 'PS',
      email: 'priya.sundaram@loyolacollege.edu',
      affiliation: 'External',
      department: 'IIT Madras Research Park',
      designation: 'Principal Applied Scientist',
      specialization: 'NLP, Document AI, Low-Resource Languages',
      panel: 'Panel A',
      phone: '+91 98401 22410',
      targetLoad: 5,
      active: true,
      linkedUid: '',
    },
    {
      id: 'judge_raghavan',
      name: 'Dr. A. Raghavan',
      initials: 'AR',
      email: 'a.raghavan@loyolacollege.edu',
      affiliation: 'Faculty',
      department: 'Department of Data Science',
      designation: 'Associate Professor',
      specialization: 'Computer Vision, Medical Imaging',
      panel: 'Panel A',
      phone: '+91 98402 33118',
      targetLoad: 5,
      active: true,
      linkedUid: '',
    },
    {
      id: 'judge_meenakshi',
      name: 'Prof. Meenakshi Iyer',
      initials: 'MI',
      email: 'meenakshi.iyer@loyolacollege.edu',
      affiliation: 'Faculty',
      department: 'Department of Data Science',
      designation: 'Assistant Professor',
      specialization: 'Statistical Learning, Healthcare Analytics',
      panel: 'Panel A',
      phone: '+91 94441 77820',
      targetLoad: 5,
      active: true,
      linkedUid: '',
    },
    {
      id: 'judge_venkatesh',
      name: 'Dr. S. Venkatesh',
      initials: 'SV',
      email: 's.venkatesh@loyolacollege.edu',
      affiliation: 'Faculty',
      department: 'Department of Data Science',
      designation: 'Professor & Senior Examiner',
      specialization: 'Time Series, Climate Modeling',
      panel: 'Panel B',
      phone: '+91 98409 61205',
      targetLoad: 5,
      active: true,
      linkedUid: '',
    },
    {
      id: 'judge_karthik',
      name: 'Mr. Karthik Subramanian',
      initials: 'KS',
      email: 'karthik.subramanian@zohocorp.com',
      affiliation: 'Industry',
      department: 'Zoho AI Labs, Chennai',
      designation: 'Lead ML Architect',
      specialization: 'MLOps, Distributed Systems, Fraud Detection',
      panel: 'Panel B',
      phone: '+91 97908 45190',
      targetLoad: 5,
      active: true,
      linkedUid: '',
    },
  ];
  for (const j of judges) {
    batch.set(doc(db, 'judges', j.id), {
      name: j.name,
      initials: j.initials,
      email: j.email.toLowerCase(),
      affiliation: j.affiliation,
      department: j.department,
      designation: j.designation,
      specialization: j.specialization,
      panel: j.panel,
      phone: j.phone,
      targetLoad: j.targetLoad,
      active: j.active,
      linkedUid: j.linkedUid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 5. Students (15 reusable records)
  const students = [
    { id: 'stu_23ds014', registerNo: '23DS014', name: 'Aarav Narayanan', cohort: 'II M.Sc. Data Science', email: '23ds014@loyolacollege.edu', phone: '+91 90031 10014', projectId: 'proj_011', projectCode: 'DS-2026-011' },
    { id: 'stu_23ds022', registerNo: '23DS022', name: 'Divya Krishnan', cohort: 'II M.Sc. Data Science', email: '23ds022@loyolacollege.edu', phone: '+91 90031 10022', projectId: 'proj_011', projectCode: 'DS-2026-011' },
    { id: 'stu_23ds039', registerNo: '23DS039', name: 'Rohan Samuel', cohort: 'II M.Sc. Data Science', email: '23ds039@loyolacollege.edu', phone: '+91 90031 10039', projectId: 'proj_011', projectCode: 'DS-2026-011' },
    { id: 'stu_24mds007', registerNo: '24MDS007', name: 'Ananya Balasubramanian', cohort: 'II M.Sc. Data Science', email: '24mds007@loyolacollege.edu', phone: '+91 90032 20007', projectId: 'proj_007', projectCode: 'DS-2026-007' },
    { id: 'stu_23ds018', registerNo: '23DS018', name: 'Vikramaditya R.', cohort: 'III B.Sc. Data Science', email: '23ds018@loyolacollege.edu', phone: '+91 90031 10018', projectId: 'proj_014', projectCode: 'DS-2026-014' },
    { id: 'stu_23ds027', registerNo: '23DS027', name: 'Shruti Natarajan', cohort: 'III B.Sc. Data Science', email: '23ds027@loyolacollege.edu', phone: '+91 90031 10027', projectId: 'proj_014', projectCode: 'DS-2026-014' },
    { id: 'stu_23ds031', registerNo: '23DS031', name: 'Daniel Joseph', cohort: 'III B.Sc. Data Science', email: '23ds031@loyolacollege.edu', phone: '+91 90031 10031', projectId: 'proj_018', projectCode: 'DS-2026-018' },
    { id: 'stu_23ds042', registerNo: '23DS042', name: 'Kavya Ramesh', cohort: 'III B.Sc. Data Science', email: '23ds042@loyolacollege.edu', phone: '+91 90031 10042', projectId: 'proj_018', projectCode: 'DS-2026-018' },
    { id: 'stu_23ds045', registerNo: '23DS045', name: 'Harishankar M.', cohort: 'III B.Sc. Data Science', email: '23ds045@loyolacollege.edu', phone: '+91 90031 10045', projectId: 'proj_018', projectCode: 'DS-2026-018' },
    { id: 'stu_24mds012', registerNo: '24MDS012', name: 'Nivedita Menon', cohort: 'II M.Sc. Data Science', email: '24mds012@loyolacollege.edu', phone: '+91 90032 20012', projectId: 'proj_021', projectCode: 'DS-2026-021' },
    { id: 'stu_24mds015', registerNo: '24MDS015', name: 'Siddharth Verma', cohort: 'II M.Sc. Data Science', email: '24mds015@loyolacollege.edu', phone: '+91 90032 20015', projectId: 'proj_022', projectCode: 'DS-2026-022' },
    { id: 'stu_24mds019', registerNo: '24MDS019', name: 'Keerthana Devi', cohort: 'II M.Sc. Data Science', email: '24mds019@loyolacollege.edu', phone: '+91 90032 20019', projectId: 'proj_022', projectCode: 'DS-2026-022' },
    { id: 'stu_24mds024', registerNo: '24MDS024', name: 'Pranav Thomas', cohort: 'II M.Sc. Data Science', email: '24mds024@loyolacollege.edu', phone: '+91 90032 20024', projectId: 'proj_023', projectCode: 'DS-2026-023' },
    { id: 'stu_23ds049', registerNo: '23DS049', name: 'Meera Sundar', cohort: 'III B.Sc. Data Science', email: '23ds049@loyolacollege.edu', phone: '+91 90031 10049', projectId: 'proj_024', projectCode: 'DS-2026-024' },
    { id: 'stu_23ds052', registerNo: '23DS052', name: 'Karthik Raja', cohort: 'III B.Sc. Data Science', email: '23ds052@loyolacollege.edu', phone: '+91 90031 10052', projectId: '', projectCode: '' },
  ];
  for (const s of students) {
    batch.set(doc(db, 'students', s.id), {
      registerNo: s.registerNo,
      name: s.name,
      department: 'Department of Data Science',
      cohort: s.cohort,
      academicYear: '2025 – 2026',
      email: s.email,
      phone: s.phone,
      projectId: s.projectId,
      projectCode: s.projectCode,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 6. Projects (8 realistic projects matching Stitch reference)
  const projects = [
    {
      id: 'proj_011',
      code: 'DS-2026-011',
      title: 'Tamil OCR Document Indexing',
      description: 'Transformer-based OCR and semantic indexing pipeline for digitized Tamil archival manuscripts combining diacritic post-correction with BM25 and dense vector retrieval.',
      category: 'Computer Vision',
      cohort: 'II M.Sc. Data Science',
      programme: 'M.Sc',
      projectType: 'team',
      facultyGuide: 'Dr. A. Raghavan',
      panel: 'Panel A',
      panelSlot: '10:30 IST',
      room: 'DS-204',
      repoUrl: 'https://github.com/loyola-ds/tamil-ocr-indexing',
      deckUrl: 'https://docs.google.com/presentation',
      status: 'finalized',
      teamMembers: [
        { studentId: 'stu_23ds014', registerNo: '23DS014', name: 'Aarav Narayanan', role: 'Lead' },
        { studentId: 'stu_23ds022', registerNo: '23DS022', name: 'Divya Krishnan', role: 'OCR Model' },
        { studentId: 'stu_23ds039', registerNo: '23DS039', name: 'Rohan Samuel', role: 'Search Index' },
      ],
      judgeIds: ['judge_priya', 'judge_raghavan', 'judge_meenakshi'],
    },
    {
      id: 'proj_007',
      code: 'DS-2026-007',
      title: 'Chest X-Ray Triage Classifier',
      description: 'Multi-label thoracic pathology detection model calibrated with temperature scaling and Grad-CAM visual explanations for rural clinic triage prioritization.',
      category: 'Healthcare Analytics',
      cohort: 'II M.Sc. Data Science',
      programme: 'M.Sc',
      projectType: 'individual',
      facultyGuide: 'Prof. Meenakshi Iyer',
      panel: 'Panel A',
      panelSlot: '11:15 IST',
      room: 'DS-204',
      repoUrl: 'https://github.com/loyola-ds/cxr-triage-net',
      deckUrl: 'https://docs.google.com/presentation',
      status: 'finalized',
      teamMembers: [
        { studentId: 'stu_24mds007', registerNo: '24MDS007', name: 'Ananya Balasubramanian', role: 'Solo Researcher' },
      ],
      judgeIds: ['judge_priya', 'judge_raghavan', 'judge_karthik'],
    },
    {
      id: 'proj_014',
      code: 'DS-2026-014',
      title: 'Predictive Monsoon Flood Forecasting',
      description: 'Spatio-temporal GNN + LSTM ensemble integrating IMD rainfall radar, reservoir discharge records, and elevation maps for 48-hour Chennai basin flood alerts.',
      category: 'Time Series & Forecasting',
      cohort: 'III B.Sc. Data Science',
      programme: 'B.Sc',
      projectType: 'team',
      facultyGuide: 'Dr. S. Venkatesh',
      panel: 'Panel B',
      panelSlot: '12:00 IST',
      room: 'Lab 2',
      repoUrl: 'https://github.com/loyola-ds/chennai-monsoon-gnn',
      deckUrl: 'https://docs.google.com/presentation',
      status: 'evaluating',
      teamMembers: [
        { studentId: 'stu_23ds018', registerNo: '23DS018', name: 'Vikramaditya R.', role: 'Lead' },
        { studentId: 'stu_23ds027', registerNo: '23DS027', name: 'Shruti Natarajan', role: 'Data Pipeline' },
      ],
      judgeIds: ['judge_priya', 'judge_venkatesh', 'judge_karthik'],
    },
    {
      id: 'proj_018',
      code: 'DS-2026-018',
      title: 'Chennai Bus Transit Delay Estimator',
      description: 'Real-time MTC route ETA forecasting using gradient boosted quantile regression over historical GPS traces, intersection congestion, and weather covariates.',
      category: 'Urban Mobility',
      cohort: 'III B.Sc. Data Science',
      programme: 'B.Sc',
      projectType: 'team',
      facultyGuide: 'Dr. A. Raghavan',
      panel: 'Panel B',
      panelSlot: '14:00 IST',
      room: 'Lab 2',
      repoUrl: 'https://github.com/loyola-ds/mtc-eta-estimator',
      deckUrl: '',
      status: 'in_progress',
      teamMembers: [
        { studentId: 'stu_23ds031', registerNo: '23DS031', name: 'Daniel Joseph', role: 'Lead' },
        { studentId: 'stu_23ds042', registerNo: '23DS042', name: 'Kavya Ramesh', role: 'Modeling' },
        { studentId: 'stu_23ds045', registerNo: '23DS045', name: 'Harishankar M.', role: 'Visualization' },
      ],
      judgeIds: ['judge_meenakshi', 'judge_venkatesh', 'judge_karthik'],
    },
    {
      id: 'proj_022',
      code: 'DS-2026-022',
      title: 'Smart Grid Peak Load Balancer',
      description: 'Probabilistic household load forecasting combined with reinforcement learning demand-response scheduling to shave urban transformer peak surges.',
      category: 'Time Series & Forecasting',
      cohort: 'II M.Sc. Data Science',
      programme: 'M.Sc',
      projectType: 'team',
      facultyGuide: 'Dr. S. Venkatesh',
      panel: 'Panel A',
      panelSlot: '14:45 IST',
      room: 'DS-204',
      repoUrl: 'https://github.com/loyola-ds/smart-grid-rl',
      deckUrl: 'https://docs.google.com/presentation',
      status: 'finalized',
      teamMembers: [
        { studentId: 'stu_24mds015', registerNo: '24MDS015', name: 'Siddharth Verma', role: 'Lead' },
        { studentId: 'stu_24mds019', registerNo: '24MDS019', name: 'Keerthana Devi', role: 'RL Agent' },
      ],
      judgeIds: ['judge_raghavan', 'judge_meenakshi'],
    },
    {
      id: 'proj_023',
      code: 'DS-2026-023',
      title: 'Clinical Trial Eligibility NLP',
      description: 'Named-entity recognition and negation-aware matching engine pairing anonymized oncology patient summaries to structured clinical trial inclusion criteria.',
      category: 'Natural Language Processing',
      cohort: 'II M.Sc. Data Science',
      programme: 'M.Sc',
      projectType: 'individual',
      facultyGuide: 'Prof. Meenakshi Iyer',
      panel: 'Panel A',
      panelSlot: '15:15 IST',
      room: 'DS-204',
      repoUrl: 'https://github.com/loyola-ds/trial-match-nlp',
      deckUrl: 'https://docs.google.com/presentation',
      status: 'evaluating',
      teamMembers: [
        { studentId: 'stu_24mds024', registerNo: '24MDS024', name: 'Pranav Thomas', role: 'Solo Researcher' },
      ],
      judgeIds: ['judge_priya', 'judge_meenakshi'],
    },
    {
      id: 'proj_024',
      code: 'DS-2026-024',
      title: 'Coastal Erosion Satellite Segmentation',
      description: 'U-Net semantic segmentation over Sentinel-2 multi-spectral imagery quantifying shoreline drift along the Tamil Nadu Coromandel coast from 2018 to 2026.',
      category: 'Computer Vision',
      cohort: 'III B.Sc. Data Science',
      programme: 'B.Sc',
      projectType: 'individual',
      facultyGuide: 'Dr. A. Raghavan',
      panel: 'Panel B',
      panelSlot: '15:45 IST',
      room: 'Lab 2',
      repoUrl: '',
      deckUrl: '',
      status: 'in_progress',
      teamMembers: [
        { studentId: 'stu_23ds049', registerNo: '23DS049', name: 'Meera Sundar', role: 'Solo Researcher' },
      ],
      judgeIds: ['judge_venkatesh', 'judge_karthik'],
    },
    {
      id: 'proj_021',
      code: 'DS-2026-021',
      title: 'Multilingual Fake News Detection',
      description: 'Cross-lingual veracity classification benchmarking XLM-RoBERTa and MuRIL across Tamil, Hindi, and English code-mixed social media claims.',
      category: 'Natural Language Processing',
      cohort: 'II M.Sc. Data Science',
      programme: 'M.Sc',
      projectType: 'individual',
      facultyGuide: 'Dr. S. Venkatesh',
      panel: 'Panel B',
      panelSlot: '16:15 IST',
      room: 'Lab 2',
      repoUrl: '',
      deckUrl: '',
      status: 'scheduled',
      teamMembers: [
        { studentId: 'stu_24mds012', registerNo: '24MDS012', name: 'Nivedita Menon', role: 'Solo Researcher' },
      ],
      judgeIds: [],
    },
  ];

  const judgeMap = new Map(judges.map((j) => [j.id, j]));

  for (const p of projects) {
    const emails = p.judgeIds
      .map((jid) => judgeMap.get(jid)?.email.toLowerCase())
      .filter((e): e is string => Boolean(e));

    batch.set(doc(db, 'projects', p.id), {
      code: p.code,
      title: p.title,
      description: p.description,
      category: p.category,
      department: 'Department of Data Science',
      cohort: p.cohort,
      programme: p.programme,
      academicYear: '2025 – 2026',
      projectType: p.projectType,
      facultyGuide: p.facultyGuide,
      panel: p.panel,
      panelSlot: p.panelSlot,
      room: p.room,
      repoUrl: p.repoUrl,
      deckUrl: p.deckUrl,
      status: p.status,
      teamMembers: p.teamMembers,
      assignedJudgeIds: p.judgeIds,
      assignedJudgeEmails: emails,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 7. Independent Assignments & Evaluations
  type SeedEval = {
    projectId: string;
    judgeId: string;
    status: 'pending' | 'draft' | 'submitted';
    scores: Record<string, number>;
    feedback: string;
    strengths: string;
    improvements: string;
    recommendation: '' | 'distinction' | 'merit' | 'pass' | 'revise';
  };

  const seedEvals: SeedEval[] = [
    // DS-2026-011 (3/3 submitted -> avg 92.5, tight spread 3 pts)
    {
      projectId: 'proj_011',
      judgeId: 'judge_priya',
      status: 'submitted',
      scores: { crit_problem: 10, crit_innovation: 14, crit_technical: 19, crit_presentation: 14, crit_application: 19, crit_overall: 18 },
      feedback: 'Exceptional diacritic recovery on degraded archival scans. Clear hybrid retrieval benchmarks.',
      strengths: 'Custom Tamil ligature tokenizer and reproducible error analysis.',
      improvements: 'Evaluate latency on CPU-only library kiosks.',
      recommendation: 'distinction',
    },
    {
      projectId: 'proj_011',
      judgeId: 'judge_raghavan',
      status: 'submitted',
      scores: { crit_problem: 9, crit_innovation: 13, crit_technical: 18, crit_presentation: 14, crit_application: 18, crit_overall: 19 },
      feedback: 'Clean ablation study demonstrating measurable CER reduction against Tesseract 5.',
      strengths: 'Strong dataset curation and well-documented dissertation.',
      improvements: 'Include synthetic skew augmentation for palm-leaf scans.',
      recommendation: 'distinction',
    },
    {
      projectId: 'proj_011',
      judgeId: 'judge_meenakshi',
      status: 'submitted',
      scores: { crit_problem: 9.5, crit_innovation: 14, crit_technical: 18.5, crit_presentation: 14.5, crit_application: 18, crit_overall: 18 },
      feedback: 'Clear viva defense with balanced contributions from all three team members.',
      strengths: 'Rigorous confidence intervals reported across test splits.',
      improvements: 'Expand query benchmark to include historical spelling variants.',
      recommendation: 'distinction',
    },
    // DS-2026-007 (3/3 submitted -> avg 88.33)
    {
      projectId: 'proj_007',
      judgeId: 'judge_priya',
      status: 'submitted',
      scores: { crit_problem: 9, crit_innovation: 13, crit_technical: 18, crit_presentation: 13, crit_application: 18, crit_overall: 18 },
      feedback: 'Thoughtful clinical probability calibration with clear decision-curve analysis.',
      strengths: 'Low false-negative rate on critical pneumothorax cases.',
      improvements: 'Validate on external hospital X-ray equipment.',
      recommendation: 'distinction',
    },
    {
      projectId: 'proj_007',
      judgeId: 'judge_raghavan',
      status: 'submitted',
      scores: { crit_problem: 9, crit_innovation: 14, crit_technical: 18, crit_presentation: 14, crit_application: 17, crit_overall: 18 },
      feedback: 'Strong solo execution. Grad-CAM overlays were clinically interpretable.',
      strengths: 'Clean modular PyTorch codebase and reproducible notebook.',
      improvements: 'Quantify subgroup fairness across age brackets.',
      recommendation: 'distinction',
    },
    {
      projectId: 'proj_007',
      judgeId: 'judge_karthik',
      status: 'submitted',
      scores: { crit_problem: 8, crit_innovation: 13, crit_technical: 17, crit_presentation: 13, crit_application: 18, crit_overall: 17 },
      feedback: 'Solid ONNX edge deployment demo with sub-120ms inference.',
      strengths: 'Practical triage UI and memory-efficient backbone.',
      improvements: 'Add audit logging for low-confidence predictions.',
      recommendation: 'merit',
    },
    // DS-2026-022 (2/2 submitted -> high variance example: 71 vs 86, spread 15 pts!)
    {
      projectId: 'proj_022',
      judgeId: 'judge_raghavan',
      status: 'submitted',
      scores: { crit_problem: 9, crit_innovation: 13, crit_technical: 17, crit_presentation: 13, crit_application: 17, crit_overall: 17 },
      feedback: 'Compelling demand-response simulation reducing peak load by 14.2%.',
      strengths: 'Well-structured RL reward formulation.',
      improvements: 'Test sensitivity to sudden tariff changes.',
      recommendation: 'merit',
    },
    {
      projectId: 'proj_022',
      judgeId: 'judge_meenakshi',
      status: 'submitted',
      scores: { crit_problem: 7, crit_innovation: 11, crit_technical: 14, crit_presentation: 11, crit_application: 14, crit_overall: 14 },
      feedback: 'Interesting concept, though simulation relies heavily on synthetic tariff profiles.',
      strengths: 'Clear visual comparison of peak shaving curves.',
      improvements: 'Include baseline MPC comparison and tighter statistical tests.',
      recommendation: 'pass',
    },
    // DS-2026-014 (2 submitted, 1 draft)
    {
      projectId: 'proj_014',
      judgeId: 'judge_priya',
      status: 'submitted',
      scores: { crit_problem: 9, crit_innovation: 12, crit_technical: 16, crit_presentation: 13, crit_application: 17, crit_overall: 16 },
      feedback: 'Strong regional relevance for Chennai northeast monsoon preparedness.',
      strengths: 'Multi-source feature alignment across rainfall and reservoir gauges.',
      improvements: 'Handle missing sensor outages gracefully during storms.',
      recommendation: 'merit',
    },
    {
      projectId: 'proj_014',
      judgeId: 'judge_karthik',
      status: 'submitted',
      scores: { crit_problem: 8, crit_innovation: 13, crit_technical: 16, crit_presentation: 12, crit_application: 16, crit_overall: 15 },
      feedback: 'Clean graph topology connecting ward-level drainage nodes.',
      strengths: 'Reproducible ETL pipeline with clear backtesting window.',
      improvements: 'Provide API latency benchmarks for 15-minute radar ingestion.',
      recommendation: 'merit',
    },
    {
      projectId: 'proj_014',
      judgeId: 'judge_venkatesh',
      status: 'draft',
      scores: { crit_problem: 9, crit_innovation: 12, crit_technical: 15 },
      feedback: 'Awaiting clarification on 2023 cyclone out-of-sample RMSE before final lock.',
      strengths: 'Strong hydrological framing.',
      improvements: '',
      recommendation: '',
    },
    // DS-2026-018 (1 submitted, 1 draft, 1 pending)
    {
      projectId: 'proj_018',
      judgeId: 'judge_karthik',
      status: 'submitted',
      scores: { crit_problem: 8, crit_innovation: 11, crit_technical: 15, crit_presentation: 12, crit_application: 16, crit_overall: 15 },
      feedback: 'Practical quantile prediction intervals for commuter ETA communication.',
      strengths: 'Good error calibration during peak evening corridors.',
      improvements: 'Address GPS ping dropouts near flyovers.',
      recommendation: 'merit',
    },
    {
      projectId: 'proj_018',
      judgeId: 'judge_meenakshi',
      status: 'draft',
      scores: { crit_problem: 8, crit_innovation: 10 },
      feedback: 'Initial review started during viva session.',
      strengths: '',
      improvements: '',
      recommendation: '',
    },
    {
      projectId: 'proj_018',
      judgeId: 'judge_venkatesh',
      status: 'pending',
      scores: {},
      feedback: '',
      strengths: '',
      improvements: '',
      recommendation: '',
    },
    // DS-2026-023 (1 submitted, 1 pending)
    {
      projectId: 'proj_023',
      judgeId: 'judge_priya',
      status: 'submitted',
      scores: { crit_problem: 9, crit_innovation: 13, crit_technical: 17, crit_presentation: 13, crit_application: 17, crit_overall: 16 },
      feedback: 'Careful handling of clinical negation cues and temporal criteria.',
      strengths: 'Solid F1 gains on oncology exclusion clauses.',
      improvements: 'Expand abbreviation disambiguation dictionary.',
      recommendation: 'merit',
    },
    {
      projectId: 'proj_023',
      judgeId: 'judge_meenakshi',
      status: 'pending',
      scores: {},
      feedback: '',
      strengths: '',
      improvements: '',
      recommendation: '',
    },
    // DS-2026-024 (2 pending)
    {
      projectId: 'proj_024',
      judgeId: 'judge_venkatesh',
      status: 'pending',
      scores: {},
      feedback: '',
      strengths: '',
      improvements: '',
      recommendation: '',
    },
    {
      projectId: 'proj_024',
      judgeId: 'judge_karthik',
      status: 'pending',
      scores: {},
      feedback: '',
      strengths: '',
      improvements: '',
      recommendation: '',
    },
  ];

  const projMap = new Map(projects.map((p) => [p.id, p]));

  for (const ev of seedEvals) {
    const p = projMap.get(ev.projectId);
    const j = judgeMap.get(ev.judgeId);
    if (!p || !j) continue;
    const aid = assignmentDocId(p.id, j.id);
    const total = Object.values(ev.scores).reduce((s, v) => s + v, 0);

    batch.set(doc(db, 'assignments', aid), {
      projectId: p.id,
      projectCode: p.code,
      projectTitle: p.title,
      programme: p.programme,
      judgeId: j.id,
      judgeName: j.name,
      judgeEmail: j.email.toLowerCase(),
      panel: p.panel,
      status: ev.status,
      assignedBy: actorEmail.toLowerCase(),
      assignedAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'evaluations', aid), {
      assignmentId: aid,
      projectId: p.id,
      projectCode: p.code,
      projectTitle: p.title,
      judgeId: j.id,
      judgeName: j.name,
      judgeEmail: j.email.toLowerCase(),
      judgeUid: '',
      status: ev.status,
      scores: ev.scores,
      totalScore: Math.round(total * 100) / 100,
      maxScore: 100,
      feedback: ev.feedback,
      strengths: ev.strengths,
      improvements: ev.improvements,
      recommendation: ev.recommendation,
      submittedAt: ev.status === 'submitted' ? now : null,
      reopenedAt: null,
      reopenedBy: '',
      reopenedReason: '',
      revisionCount: ev.status === 'submitted' ? 1 : 0,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 8. Initial Audit Logs
  const logs = [
    {
      id: 'audit_seed_1',
      action: 'EVALUATION_SUBMITTED',
      entityType: 'evaluation',
      entityId: 'proj_011__judge_meenakshi',
      entityLabel: 'DS-2026-011 · Tamil OCR Document Indexing',
      actorEmail: 'meenakshi.iyer@loyolacollege.edu',
      actorName: 'Prof. Meenakshi Iyer',
      actorRole: 'judge',
      details: 'Locked independent evaluation (92.5 / 100). Project reached 3/3 submissions.',
    },
    {
      id: 'audit_seed_2',
      action: 'EVALUATION_SUBMITTED',
      entityType: 'evaluation',
      entityId: 'proj_007__judge_karthik',
      entityLabel: 'DS-2026-007 · Chest X-Ray Triage Classifier',
      actorEmail: 'karthik.subramanian@zohocorp.com',
      actorName: 'Mr. Karthik Subramanian',
      actorRole: 'judge',
      details: 'Locked independent evaluation (86.0 / 100). Project reached 3/3 submissions.',
    },
    {
      id: 'audit_seed_3',
      action: 'EVALUATION_SUBMITTED',
      entityType: 'evaluation',
      entityId: 'proj_014__judge_priya',
      entityLabel: 'DS-2026-014 · Predictive Monsoon Flood Forecasting',
      actorEmail: 'priya.sundaram@loyolacollege.edu',
      actorName: 'Dr. Priya Sundaram',
      actorRole: 'judge',
      details: 'Locked independent evaluation (83.0 / 100).',
    },
    {
      id: 'audit_seed_4',
      action: 'DATASET_INITIALIZED',
      entityType: 'event',
      entityId: 'default',
      entityLabel: 'Capstone Evaluation 2026',
      actorEmail: actorEmail.toLowerCase(),
      actorName,
      actorRole: 'admin',
      details: 'Loaded Loyola College Data Science Capstone 2026 dataset (8 projects, 15 students, 5 judges, 6 criteria, 18 allocations).',
    },
  ];
  for (const log of logs) {
    batch.set(doc(db, 'auditLogs', log.id), {
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      entityLabel: log.entityLabel,
      actorEmail: log.actorEmail,
      actorName: log.actorName,
      actorRole: log.actorRole,
      details: log.details,
      timestamp: now,
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch/seedCapstoneDataset');
  }
}
