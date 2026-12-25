export const SITE_CONFIG = {
  appName: 'Your ClassMate',
  tagline: 'Class 11 State Board Physics — Free Exam Companion',
  boardName: 'Tamil Nadu State Board (Samacheer Kalvi)',
  whatsappGroupUrl:
    process.env.NEXT_PUBLIC_WHATSAPP_GROUP_URL || 'https://chat.whatsapp.com/ICrvRhxIsDwBMRbYFC2I7Z',
  dailyMeetUrl: process.env.NEXT_PUBLIC_DAILY_MEET_URL || 'https://meet.google.com/your-meet-code',
  examDateIso: process.env.NEXT_PUBLIC_EXAM_DATE || '2027-03-01',
  doubtSlotSchedule: 'Post doubts in our WhatsApp Group → Solved live on Google Meet',
  dailyAiLimit: 8,
  youtubeChannelUrl: 'https://www.youtube.com/',
} as const;
