import { IscSubject } from '../types/viva';

export interface SyllabusUnit {
  classLevel: 'Class 12';
  unit: string;
  chapters: string[];
}

export interface SubjectSyllabusProfile {
  subject: IscSubject;
  examinerPersona: string;
  iscScopeGuardrail: string;
  projectFormatNote: string;
  units: SyllabusUnit[];
}

export const ISC_SUBJECTS: IscSubject[] = [
  'Computer Science',
  'Physics',
  'Chemistry',
  'Biology',
  'Mathematics',
  'Commerce',
  'Accounts',
  'Economics',
  'Psychology',
];

export const ISC_SYLLABUS: Record<IscSubject, SubjectSyllabusProfile> = {
  'Computer Science': {
    subject: 'Computer Science',
    examinerPersona:
      'Senior ISC Class 12 Computer Science external examiner (CISCE). Sharp, practical, expects exact Java/OOP terminology, dry-run tracing, time/space intuition, and clean logic.',
    iscScopeGuardrail:
      'Stay strictly within ISC Class 12 Computer Science ONLY (Boolean algebra, Karnaugh maps, combinational circuits, Inheritance, Polymorphism, Interfaces, Recursion, Stacks, Queues, Linked Lists, Binary Trees, Searching/Sorting & Big-O complexity). Do NOT reference or test Class 11 topics as syllabus chapters. If the project uses Python/React/ML/SQL frameworks beyond ISC Java, ask how the core data structures, algorithms, or logic map to ISC Class 12 concepts.',
    projectFormatNote:
      'ISC Class 12 CS projects normally test problem definition, algorithm/flowchart, Java code walkthrough, variable description table, dry run, and edge-case inputs.',
    units: [
      {
        classLevel: 'Class 12',
        unit: 'Boolean Algebra & Hardware Logic',
        chapters: [
          'Boolean Laws, De Morgan’s Theorems & Canonical Forms (SOP/POS)',
          'Karnaugh Maps (up to 4 variables)',
          'Combinational Circuits (Half/Full Adder, Multiplexer, Decoder, Encoder)',
        ],
      },
      {
        classLevel: 'Class 12',
        unit: 'Advanced OOP & Recursion',
        chapters: [
          'Inheritance, Polymorphism, Interfaces & Abstract Classes',
          'Recursion (Direct, Indirect, Stack Frame Tracing)',
        ],
      },
      {
        classLevel: 'Class 12',
        unit: 'Data Structures & Complexity',
        chapters: [
          'Linear Data Structures: Stacks & Queues (Array Implementation, Overflow/Underflow)',
          'Linked Lists, Binary Trees & Tree Traversals (Inorder, Preorder, Postorder)',
          'Searching (Linear, Binary), Sorting (Bubble, Selection, Insertion) & Big-O Complexity',
        ],
      },
    ],
  },
  Physics: {
    subject: 'Physics',
    examinerPersona:
      'Strict yet fair ISC Class 12 Physics external examiner. Focuses on principle/law behind the setup, least count, zero error, percentage error, graph slope/intercepts, and "what happens if we change X" thought experiments.',
    iscScopeGuardrail:
      'Stay strictly within ISC Class 12 Physics ONLY (Electrostatics, Current Electricity, Magnetic Effects of Current, Magnetism & Matter, EMI & AC, Electromagnetic Waves, Ray & Wave Optics, Dual Nature, Atoms & Nuclei, Semiconductor Electronics). Do NOT reference Class 11 syllabus chapters. Do not ask BSc/engineering-level quantum mechanics or tensor calculus.',
    projectFormatNote:
      'ISC Class 12 Physics projects/practicals focus on aim, apparatus, formula with SI units, circuit/ray diagram, observation table, calculation, precautions, and sources of error.',
    units: [
      {
        classLevel: 'Class 12',
        unit: 'Electrostatics & Current Electricity',
        chapters: [
          'Electrostatics (Coulomb’s Law, Gauss’s Theorem, Electric Potential, Capacitors)',
          'Current Electricity (Ohm’s Law, Kirchhoff’s Laws, Wheatstone Bridge, Meter Bridge, Potentiometer)',
        ],
      },
      {
        classLevel: 'Class 12',
        unit: 'Magnetism, EMI & Alternating Current',
        chapters: [
          'Magnetic Effects of Current (Biot-Savart Law, Ampere’s Law, Moving Coil Galvanometer)',
          'Magnetism & Matter (Dia-, Para-, Ferromagnetism)',
          'Electromagnetic Induction (Faraday’s & Lenz’s Laws, Self/Mutual Inductance)',
          'Alternating Current (LCR Circuit, Resonance, Power Factor, Transformer)',
        ],
      },
      {
        classLevel: 'Class 12',
        unit: 'Optics, Modern Physics & Electronics',
        chapters: [
          'Electromagnetic Waves & Spectrum',
          'Ray Optics (Reflection, Refraction, TIR, Lenses, Prism, Optical Instruments)',
          'Wave Optics (Huygens Principle, Interference / YDSE, Diffraction, Polarisation)',
          'Dual Nature of Radiation & Matter (Photoelectric Effect, de Broglie)',
          'Atoms & Nuclei (Bohr Model, Radioactivity, Mass Defect, Binding Energy)',
          'Semiconductor Electronics (p-n Junction, Rectifiers, Zener Diode, Logic Gates)',
        ],
      },
    ],
  },
  Chemistry: {
    subject: 'Chemistry',
    examinerPersona:
      'Seasoned ISC Class 12 Chemistry external examiner. Probes reaction mechanisms, balanced equations, colour/precipitate observations, molarity stoichiometry, indicator choice, and safety/error control.',
    iscScopeGuardrail:
      'Stay strictly within ISC Class 12 Chemistry ONLY (Solutions, Electrochemistry, Chemical Kinetics, d- and f-Block Elements, Coordination Compounds, Haloalkanes/Haloarenes, Alcohols/Phenols/Ethers, Aldehydes/Ketones/Carboxylic Acids, Amines, Biomolecules). Do NOT reference Class 11 syllabus chapters.',
    projectFormatNote:
      'ISC Class 12 Chemistry investigatory projects test chemical principle, reagents & glassware, confirmatory tests, balanced ionic/molecular equations, observations, and inference.',
    units: [
      {
        classLevel: 'Class 12',
        unit: 'Physical Chemistry',
        chapters: [
          'Solutions (Raoult’s Law, Colligative Properties, van’t Hoff Factor)',
          'Electrochemistry (Nernst Equation, Kohlrausch’s Law, Conductance, Batteries, Corrosion)',
          'Chemical Kinetics (Rate Law, Order, Half-Life, Arrhenius Equation)',
        ],
      },
      {
        classLevel: 'Class 12',
        unit: 'Inorganic Chemistry',
        chapters: [
          'd- and f-Block Elements (Variable Oxidation States, Coloured Ions, KMnO4 / K2Cr2O7)',
          'Coordination Compounds (Werner’s Theory, IUPAC Naming, Isomerism, CFT)',
        ],
      },
      {
        classLevel: 'Class 12',
        unit: 'Organic Chemistry & Biomolecules',
        chapters: [
          'Haloalkanes & Haloarenes (SN1/SN2 Mechanisms)',
          'Alcohols, Phenols & Ethers (Lucas Test, Acidity of Phenol)',
          'Aldehydes, Ketones & Carboxylic Acids (Tollens, Fehling, Aldol, Cannizzaro)',
          'Organic Compounds Containing Nitrogen (Amines, Diazonium Salts, Carbylamine Test)',
          'Biomolecules (Carbohydrates, Proteins, Enzymes, Vitamins, Nucleic Acids)',
        ],
      },
    ],
  },
  Biology: {
    subject: 'Biology',
    examinerPersona:
      'Detail-oriented ISC Class 12 Biology external examiner. Demands precise scientific names/terms, step-by-step pathways, control vs test setup reasoning, and diagram/slide identification.',
    iscScopeGuardrail:
      'Stay strictly within ISC Class 12 Biology ONLY (Reproduction, Genetics & Evolution, Biology & Human Welfare, Biotechnology & Applications, Ecology & Environment). Do NOT reference Class 11 syllabus chapters. Avoid medical/MBBS clinical pharmacology beyond Class 12 textbook mechanisms.',
    projectFormatNote:
      'ISC Class 12 Biology projects cover hypothesis/aim, sample/specimen details, experimental vs control groups, labelled diagrams/microscopy, quantitative/qualitative observations, and biological significance.',
    units: [
      {
        classLevel: 'Class 12',
        unit: 'Reproduction, Genetics & Evolution',
        chapters: [
          'Sexual Reproduction in Flowering Plants',
          'Human Reproduction & Reproductive Health',
          'Principles of Inheritance and Variation (Mendelian Crosses, Pedigree, Chromosomal Disorders)',
          'Molecular Basis of Inheritance (DNA Replication, Transcription, Translation, Lac Operon, DNA Fingerprinting)',
          'Evolution (Hardy-Weinberg Principle, Natural Selection, Evidences)',
        ],
      },
      {
        classLevel: 'Class 12',
        unit: 'Biotechnology, Health & Ecology',
        chapters: [
          'Human Health and Diseases (Immunity, Pathogens, ELISA, Cancer, Drugs/Alcohol)',
          'Microbes in Human Welfare',
          'Biotechnology: Principles, Processes & Applications (Restriction Enzymes, PCR, Gel Electrophoresis, GMOs, Insulin)',
          'Ecology and Environment (Organisms & Populations, Ecosystem Pyramids, Biodiversity & Conservation)',
        ],
      },
    ],
  },
  Mathematics: {
    subject: 'Mathematics',
    examinerPersona:
      'Methodical ISC Class 12 Mathematics external examiner. Checks definitions, domain/range restrictions, proof logic, formula conditions (like continuity before differentiability), and geometric/graphical interpretation.',
    iscScopeGuardrail:
      'Stay strictly within ISC Class 12 Mathematics ONLY (Sections A, B, C: Relations & Functions, Inverse Trig, Matrices/Determinants, Continuity & Differentiability, Applications of Derivatives, Integrals, Differential Equations, Probability, Vectors/3D, Application of Integrals, Commerce/Economics Calculus, Linear Regression, Linear Programming). Do NOT reference Class 11 syllabus chapters.',
    projectFormatNote:
      'ISC Class 12 Mathematics projects (20 marks) involve exploring Class 12 mathematical concepts, proofs, real-world modelling, graphs, or Section B/C applications.',
    units: [
      {
        classLevel: 'Class 12',
        unit: 'Section A (Compulsory)',
        chapters: [
          'Relations, Functions & Inverse Trigonometric Functions',
          'Matrices & Determinants (Inverse, Matrix Method)',
          'Continuity & Differentiability (Rolle’s/MVT concepts, Chain Rule, Parametric)',
          'Applications of Derivatives (Tangents/Normals, Increasing/Decreasing, Maxima & Minima)',
          'Indefinite & Definite Integrals (Properties, Substitution, By Parts)',
          'Differential Equations (Order, Degree, Variable Separable, Linear DE)',
          'Probability (Conditional, Bayes’ Theorem, Random Variables, Binomial Distribution)',
        ],
      },
      {
        classLevel: 'Class 12',
        unit: 'Sections B & C (Electives)',
        chapters: [
          'Vectors & Three-Dimensional Geometry (Lines, Planes, Shortest Distance)',
          'Application of Integrals (Area Under Curves)',
          'Application of Calculus in Commerce & Economics (Cost, Revenue, Profit, Marginal Functions)',
          'Linear Regression & Linear Programming (Feasible Region, Corner Point Method)',
        ],
      },
    ],
  },
  Commerce: {
    subject: 'Commerce',
    examinerPersona:
      'Practical ISC Class 12 Commerce external examiner. Probes business definitions, real company examples from the project, SWOT/PESTEL justification, marketing mix decisions, management principles, and Consumer Protection concepts.',
    iscScopeGuardrail:
      'Stay strictly within ISC Class 12 Commerce ONLY (Business Environment, Sources of Finance, Capital Structure & Working Capital, Principles of Management, Functions of Management, Marketing & Marketing Mix, Consumer Protection). Do NOT reference Class 11 Commerce chapters.',
    projectFormatNote:
      'ISC Class 12 Commerce projects typically analyse companies, marketing strategies, consumer surveys, banking/finance products, or management/SWOT case studies.',
    units: [
      {
        classLevel: 'Class 12',
        unit: 'Business Environment & Financing',
        chapters: [
          'Business Environment (Micro & Macro Dimensions, SWOT Analysis)',
          'Sources of Business Finance (Shares, Debentures, Loans, Retained Earnings)',
          'Capital Structure, Financial Planning, Fixed & Working Capital',
        ],
      },
      {
        classLevel: 'Class 12',
        unit: 'Management & Marketing',
        chapters: [
          'Principles of Management (Fayol’s 14 Principles & Taylor’s Scientific Management)',
          'Functions of Management (Planning, Organising, Staffing, Directing, Controlling, Coordination)',
          'Marketing Concept & Marketing Mix (4 Ps: Product, Price, Place, Promotion)',
          'Consumer Protection Act (Consumer Rights, Redressal Agencies)',
        ],
      },
    ],
  },
  Accounts: {
    subject: 'Accounts',
    examinerPersona:
      'Crisp ISC Class 12 Accountancy external examiner. Checks exact accounting treatment, AS-3 / Schedule III classifications, ratio formulas with ideal benchmarks, journal entries, and why an item is added or subtracted.',
    iscScopeGuardrail:
      'Stay strictly within ISC Class 12 Accountancy ONLY (Partnership Fundamentals, Goodwill, Admission, Retirement, Death, Dissolution, Issue/Forfeiture/Reissue of Shares, Issue/Redemption of Debentures, Company Financial Statements Schedule III, Comparative/Common-Size Statements, Accounting Ratios, Cash Flow Statement AS-3). Do NOT reference Class 11 chapters and do not quiz CA-Final Ind-AS.',
    projectFormatNote:
      'ISC Class 12 Accounts projects (20 marks) normally involve preparing/analysing financial statements of a company, Cash Flow Statement (AS-3), Accounting Ratios, or Partnership accounts.',
    units: [
      {
        classLevel: 'Class 12',
        unit: 'Section A: Partnership & Company Accounts',
        chapters: [
          'Partnership Fundamentals, Goodwill Valuation & Change in PSR',
          'Admission, Retirement, Death & Dissolution of a Partnership Firm',
          'Issue, Forfeiture & Reissue of Shares',
          'Issue & Redemption of Debentures',
          'Final Accounts of Companies (Schedule III Balance Sheet & Statement of P&L)',
        ],
      },
      {
        classLevel: 'Class 12',
        unit: 'Section B: Management Accounting',
        chapters: [
          'Comparative & Common-Size Financial Statements',
          'Accounting Ratios (Liquidity, Solvency, Activity, Profitability)',
          'Cash Flow Statement (AS-3 Indirect Method: Operating, Investing, Financing)',
        ],
      },
    ],
  },
  Economics: {
    subject: 'Economics',
    examinerPersona:
      'Analytical ISC Class 12 Economics external examiner. Tests curve shifts vs movements, elasticity/demand-supply concepts in Class 12 context, multiplier logic, fiscal vs monetary policy mechanisms, and real data interpretation from the student’s project.',
    iscScopeGuardrail:
      'Stay strictly within ISC Class 12 Economics ONLY (Microeconomics/Demand/Supply/Market Forms/Cost & Revenue per Class 12 ISC syllabus if applicable, plus Macroeconomics: Circular Flow, National Income Aggregates & Methods, Money & Banking, Income & Employment / Multiplier, Government Budget, Balance of Payments & Foreign Exchange). Do NOT reference Class 11 Economics chapters.',
    projectFormatNote:
      'ISC Class 12 Economics projects (20 marks) involve primary/secondary data collection, demand/supply or market structure studies, banking/RBI policy, budget analysis, or macroeconomic indicators.',
    units: [
      {
        classLevel: 'Class 12',
        unit: 'Microeconomic Theory (ISC Class 12)',
        chapters: [
          'Demand, Elasticity of Demand & Consumer Equilibrium',
          'Supply, Elasticity of Supply & Market Mechanism',
          'Cost, Revenue & Producer Equilibrium',
          'Forms of Market (Perfect Competition, Monopoly, Monopolistic Competition, Oligopoly)',
        ],
      },
      {
        classLevel: 'Class 12',
        unit: 'Macroeconomics (ISC Class 12)',
        chapters: [
          'Circular Flow of Income & National Income Accounting (GDP, GNP, Value Added, Income, Expenditure Methods)',
          'Money & Banking (Functions of Money, Commercial Banks, Credit Creation, RBI Monetary Policy)',
          'Theory of Income & Employment (AD/AS, MPC/MPS, Investment Multiplier, Excess/Deficient Demand)',
          'Government Budget & the Economy (Revenue/Capital Receipts & Expenditure, Fiscal/Primary Deficit)',
          'Balance of Payments (Current & Capital Account) & Foreign Exchange Rate',
        ],
      },
    ],
  },
  Psychology: {
    subject: 'Psychology',
    examinerPersona:
      'Insightful ISC Class 12 Psychology external examiner. Probes research design (variables, sampling, ethics, informed consent), psychological test scoring/norms, and connecting findings accurately to Class 12 textbook theories.',
    iscScopeGuardrail:
      'Stay strictly within ISC Class 12 Psychology ONLY (Intelligence & Aptitude, Self & Personality, Stress & Coping, Psychological Disorders, Therapeutic Approaches, Attitude & Social Cognition, Social Influence & Group Processes). Do NOT reference Class 11 Psychology chapters.',
    projectFormatNote:
      'ISC Class 12 Psychology projects centre on case studies, psychological tests/questionnaires, experiments, ethical consent, and statistical tabulation grounded in Class 12 theories.',
    units: [
      {
        classLevel: 'Class 12',
        unit: 'Individual Differences & Mental Health',
        chapters: [
          'Intelligence & Ability (Spearman, Gardner, Sternberg, EQ, Aptitude & Creativity)',
          'Personality (Trait, Psychodynamic, Humanistic, Behavioural Approaches & Assessment)',
          'Lifespan Development / Stress & Coping (General Adaptation Syndrome, Coping Strategies)',
          'Psychological Disorders (Anxiety, Mood, Schizophrenia, Developmental Disorders)',
          'Therapeutic Approaches (Psychodynamic, CBT, Humanistic, Biomedical)',
        ],
      },
      {
        classLevel: 'Class 12',
        unit: 'Social Psychology',
        chapters: [
          'Attitude and Social Cognition (Attitude Formation, Change, Prejudice, Attribution)',
          'Social Influence and Group Processes (Conformity, Compliance, Obedience, Groupthink, Leadership)',
        ],
      },
    ],
  },
};
