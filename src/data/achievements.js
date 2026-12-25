// Facts and media of the Achievements chapter; every word lives in i18n (achievements.items.<id>).
// `modes` names the showcase modes an item speaks for. Order inside a group is brightest first.
export const ACHIEVEMENT_GROUPS = ['awards', 'certifications', 'credentials'];

export const ACHIEVEMENTS = [
  { id: 'tokenLeader', type: 'awards', modes: ['ux'], project: 'kintra', image: { src: '/achievements/token-leader.webp', width: 1600, height: 1126 } },
  { id: 'momoTechContest', type: 'awards', modes: ['ux'], project: 'finshield', image: { src: '/achievements/momo-top-100.webp', width: 1600, height: 1131 } },
  { id: 'luongDien', type: 'awards', modes: ['video'] },
  { id: 'edura', type: 'awards', modes: ['ux'], project: 'edura' },
  { id: 'studentAmbassador', type: 'certifications', modes: ['ux', 'video', '3d'], image: { src: '/achievements/google-student-ambassador.webp', width: 1600, height: 1114 } },
  { id: 'businessAnalysis', type: 'certifications', modes: ['ux'],
    verify: { provider: 'Coursera', url: 'https://www.coursera.org/account/accomplishments/verify/4UHMEP9UIQZQ' },
    image: { src: '/achievements/ibm-business-analysis.webp', width: 1198, height: 928 } },
  { id: 'aiFundamentals', type: 'certifications', modes: ['ux', 'video', '3d'],
    verify: { provider: 'Coursera', url: 'https://www.coursera.org/account/accomplishments/verify/P0M2XM4BFGO3' },
    image: { src: '/achievements/google-ai-fundamentals.webp', width: 1198, height: 928 } },
  { id: 'videoEditing', type: 'certifications', modes: ['video'] },
  { id: 'ielts', type: 'credentials', modes: ['ux', 'video', '3d'] },
];
