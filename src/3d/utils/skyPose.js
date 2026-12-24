// Achievements is read under the sky Experience opens with: Education's wave leads there and
// the shot holds until Experience picks it up, so the approved transitions stay untouched.
// Every sky/camera function resolves its chapter through here first.
const HELD_AT_OPENING = 'experience';

export const skyChapter = chapter => chapter === 'achievements' ? HELD_AT_OPENING : chapter;
export const skyProgress = (chapter, progress) => chapter === 'achievements' ? 0 : progress;
