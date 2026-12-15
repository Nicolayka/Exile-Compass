export const tutorialTopics = ['capture','search','compare','filter','sekhema','chaos','ritual','expedition','gear','instilling'] as const;
export type TutorialTopic = typeof tutorialTopics[number];

export type TutorialClip = {src:string;poster?:string};
// Add only recordings of the real game and overlay, with captions in the UI language.
export const tutorialClips: Partial<Record<TutorialTopic,Partial<Record<'ru'|'en',TutorialClip>>>> = {};
