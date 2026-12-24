/**
 * 60 warm, inquisitive prompts for the daily note composer.
 * These are seeded on install and shown as optional inspiration.
 */
export const DEFAULT_PROMPTS: string[] = [
  // Everyday joy
  'What small thing made you smile today?',
  'What moment today felt just right?',
  'What did you enjoy that you usually take for granted?',
  'Who made your day a little easier?',
  'What taste, smell, or sound brought you comfort today?',
  'What did you look forward to today, even a little?',
  'What made you laugh or almost laugh today?',
  'Was there a moment of quiet today that felt good?',
  'What was the coziest part of your day?',
  'Did anything feel easier today than you expected?',

  // Connection
  'Who did you think about with warmth today?',
  'Did you have a conversation that left you feeling good?',
  'Who showed up for you recently, even in a small way?',
  'What did you appreciate about someone close to you today?',
  'Did a stranger do something kind today?',
  'Who made you feel seen or understood recently?',
  'Is there someone you are grateful to have in your life right now?',
  'What does the person you love most bring to your life?',

  // Nature and surroundings
  'Did you notice anything beautiful outside today?',
  'What was the light like at some point in your day?',
  'Did you step outside today? What did you notice?',
  'Was there a moment where you felt present in your body?',
  'What season detail caught your eye this week?',

  // Progress and growth
  'What did you do today that felt like caring for yourself?',
  'What did you figure out or learn, even something tiny?',
  'What is something you did this week that you are quietly proud of?',
  'Did you try something that scared you a little?',
  'What is one thing you did better today than yesterday?',
  'Did you make a choice today that felt aligned with who you want to be?',
  'What habit or routine brought you calm today?',

  // Reflection
  'What were you worried about recently that turned out okay?',
  'What surprised you today in a good way?',
  'What do you feel grateful for that you rarely say out loud?',
  'What is one thing you have right now that you once really wanted?',
  'If you had to describe today in one word, what would it be?',
  'What feeling showed up the most today, and where did it come from?',
  'What did today teach you, even quietly?',
  'What would you tell a friend who had the same kind of day you had?',
  'What part of today would you want to remember a year from now?',

  // Comfort
  'What gave you energy today?',
  'What helped you feel safe or at ease?',
  'What is something at home that makes your life better every day?',
  'What is a simple pleasure you experienced recently?',
  'What did you eat today that was actually good?',
  'Did music, a book, or a show bring you comfort today?',
  'What helped you breathe a little easier this week?',

  // Imagination and meaning
  'What made you feel like yourself today?',
  'What is something you are quietly looking forward to?',
  'What do you want to remember about this period of your life?',
  'What feels meaningful to you right now, even if no one else sees it?',
  'What is something that is going well that you have not stopped to acknowledge?',
  'If today were a scene in a movie, what would be the happy detail in the background?',
  'What is one thing that is still good, even on a hard day?',

  // Gratitude with texture
  'What small convenience made your life easier today?',
  'What are you grateful for that money cannot buy?',
  'What is something about where you live that you love?',
  'What in your daily routine would you miss if it disappeared?',
  'Who in your past shaped who you are today in a good way?',
  'What is something about your life right now that your younger self would be happy about?',
  'What is something simple that you have today that feels like enough?',
];

/**
 * The prompt for a given day. Ids are 1-based positions in DEFAULT_PROMPTS and are
 * stored on notes, so only ever append to that list.
 */
export function promptForDay(dateKey: string): { id: number; text: string } {
  const dayNumber = Math.floor(Date.parse(`${dateKey}T00:00:00Z`) / 86_400_000);
  // 7 is coprime with 60, so all prompts appear once before any repeats.
  const index = (dayNumber * 7) % DEFAULT_PROMPTS.length;
  return { id: index + 1, text: DEFAULT_PROMPTS[index] };
}

export function promptById(id: number | null): string | null {
  return id === null ? null : (DEFAULT_PROMPTS[id - 1] ?? null);
}
