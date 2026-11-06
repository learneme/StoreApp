export type Level = 'Beginner' | 'Intermediate' | 'Advanced';
export type AppStatus = 'Pending review' | 'Contacted' | 'Selected' | 'Payment pending' | 'Confirmed' | 'Completed' | 'Left' | 'Quit' | 'Rejected' | 'Withdrawn';
export interface Formation {
  id: number; title: string; slug: string; category: string; level: Level; tags: string[];
  description: string; longDescription: string; image: string; video?: string; hours: number;
  weeks: number; price: number; programId?: number; featured?: boolean; outcomes: string[];
  curriculum: { title: string; hours: number }[];
}
export interface Program { id: number; title: string; subtitle: string; description: string; image: string; formationIds: number[]; price: number; level: string; }
export interface Season { id: number; name: string; formationId: number; startsAt: string; endsAt: string; capacity: number; enrolled: number; status: 'Planning' | 'Open' | 'Full' | 'In progress' | 'Completed'; }
export interface Student { id: number; name: string; email: string; phone: string; joinedAt: string; activeEnrollments: number; }
export interface Application { id: number; studentId: number; formationId: number; seasonId: number; createdAt: string; status: AppStatus; note?: string; }
