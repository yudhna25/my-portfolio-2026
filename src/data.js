export const THEME = {
  void: '#07080D',
  nebula: '#0B0C12',
  surface: '#12131A',
  elevated: '#1A1A1A',
  textPrimary: '#EDEBE3',
  textSecondary: '#999999',
};

export const PORTFOLIO_DATA = {
  profile: {
    name: 'Tran Vu Anh Duy',
    role: 'AI Product Designer',
    email: 'anhduy25work@gmail.com',
    phone: '0822 021 418',
    facebook: 'https://www.facebook.com/tvad.25',
  },
  intro: {
    line1: 'PORTFOLIO',
    line2: '2026',
    sub: 'Bridging the gap between functional UI and cinematic storytelling.',
  },
  projects: [
    {
      id: '01',
      title: 'EDURA LMS',
      subtitle: 'LMS',
      category: 'Product Design',
      description:
        "A learning platform designed to combat user fatigue through strict visual hierarchy and seamless user journeys. Rated 'Excellent' for UX innovation.",
      tags: ['UX Research', 'UI Design', 'Prototyping'],
      imageUrl: '/project1.webp',
      link: 'https://www.behance.net/gallery/241524417/Edura-LMS',
    },
    {
      id: '02',
      title: 'VERIS APP',
      subtitle: 'SOCIAL',
      category: 'UX/UI Design',
      description:
        'A next-generation social networking prioritizing user privacy and emotion. Redefined the feed algorithm interface for clarity.',
      tags: ['Mobile App', 'User Interface', 'Interaction'],
      imageUrl: '/project2.webp',
    },
    {
      id: '03',
      title: 'FINSHIELD AI',
      subtitle: 'PRODUCT',
      category: 'Product Design',
      description:
        'An anti-scam shield for the moment before money leaves the wallet: it reads messages, bill photos and VietQR codes, shows why they look suspicious, then adds a 15-second brake and a relative who can look it over.',
      tags: ['Product Design', 'UX Research', 'Fraud Prevention'],
      imageUrl: '/project3.webp',
      link: 'https://finshield-ai-phi.vercel.app',
      deck: '/finshield/finshield-ai-pitch.pdf',
      repo: 'https://github.com/yudhna25/finshield-ai-momo-techday-2026',
      event: true,
    },
    {
      id: '04',
      title: 'STELLAR ODYSSEY',
      subtitle: 'WEB',
      category: 'Creative Development',
      description:
        'The very site you are travelling through: a portfolio told in gravity across 10 seamless chapters, guided by a black hole, a comet and living nebulae.',
      tags: ['Creative Development', 'WebGL / GLSL', 'Motion Design'],
      imageUrl: '/project4.webp',
    },
    {
      id: '05',
      title: 'KINTRA',
      subtitle: 'PRODUCT',
      category: 'Product Design',
      description:
        'TOKEN LEADER at Designathon 2026: a platform that matches Vietnamese workers already living in Aichi, Japan with factories that need them, with a 24-hour HR answer.',
      tags: ['Product Design', 'AI Matching', 'Prototype'],
      imageUrl: '/project5.webp',
      link: 'https://team7designathon-viecnhanh.vercel.app/hub',
      caseStudy: '/kintra-prd/',
      repo: 'https://github.com/yudhna25/Designathon-team7',
      award: true,
    },
  ],
  tools: [
    { id: 'figma', icon: '/icons/figma.png' },
    { id: 'photoshop', icon: '/icons/ps.png' },
    { id: 'illustrator', icon: '/icons/ai.png' },
    { id: 'afterEffects', icon: '/icons/ae.png' },
    { id: 'videoEditing', icon: '/icons/pr.png' },
    { id: 'generativeAi', icon: null },
  ],
  skills: [
    'Design Thinking',
    'AI-Assisted Design',
    'Motion Graphics',
    'Project Management',
    'Time Management',
    'Adaptability',
    'Teamwork',
    'Attention to Detail',
  ],
  experience: [
    {
      id: 'hosanaMedia',
      company: 'HOSANA MEDIA',
      role: 'Multimedia Executive',
      year: 'Sep 2024 – Feb 2025',
      type: 'Full-time',
      details:
        'Produced high-impact marketing assets (packaging, banners). Managed end-to-end filming and editing for TVCs & MVs.',
    },
    {
      id: 'upwork',
      company: 'UPWORK',
      role: 'Multimedia Creator',
      year: '2024 – Present',
      type: 'Freelance',
      details:
        'Created and optimized video content for cross-platform growth. Filmed and edited promotional videos. UI/Visual design services.',
    },
    {
      id: 'designveloper',
      company: 'DESIGNVELOPER',
      role: 'UX/UI Designer Intern',
      year: 'Sep 2025 – Dec 2025',
      type: 'Internship',
      details:
        'Conducted UX research via surveys. Designed brand-consistent UI, optimizing layout and typography. Design handoff with Developers.',
    },
    {
      id: 'aipowers',
      company: 'AIPOWERS',
      role: 'UX/UI Designer',
      year: '2026 – Present',
      type: 'Full-time',
      details:
        'Design end-to-end UX/UI for AI-powered B2B SaaS products (internal, under NDA). Partner with PM and engineers to turn business requirements into clear flows, apply AI tools to shorten design validation, and check UI quality before each release.',
    },
  ],
  education: [
    {
      school: 'Saigon University',
      degree: "Bachelor's Degree in Information Technology",
      year: '2021 – 2026',
      details:
        'Graduated Good Tier. Focus: System Analysis and Design, HCI, Usability Testing, Web/App Prototyping.',
    },
    {
      school: 'Arena Multimedia',
      degree: 'Advanced Diploma in Multimedia',
      year: '2024 – Present',
      details:
        'Distinction Tier Semester 2 (UX/UI). Focus: user-centric design, mobile prototyping, wireframing, responsive web.',
    },
    {
      school: 'Green Academy',
      degree: 'Certificate in Professional Video Editing',
      year: '2022 – 2023',
      details:
        'Distinction. Focus: VFX compositing, motion graphics. Top-performing student in Premiere and After Effects.',
    },
  ],
};

