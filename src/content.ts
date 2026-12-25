/**
 * Every fact on the site lives here. Home, Quick view and the farm panels all read this file.
 */
export type ProjectId = 'trade' | 'gridiron' | 'teachly' | 'minewatch';
export type PlaceId = 'market' | 'workshop' | 'post' | 'cabin' | 'library';

export interface Link { label: string; url: string }
export interface Project {
  id: ProjectId;
  name: string;
  text: string;
  stack: string[];
  /** Public repo. Leave it out to show no link. */
  repo?: string;
  /** Working live demo. Leave it out to show no link. */
  demo?: string;
}
export interface Job { org: string; city: string; role: string; dates: string; text?: string }

interface Content {
  name: string;
  intro: string;
  /** Path of the PDF inside public/. Leave it out to hide every resume link. */
  resume?: string;
  links: { github: Link; linkedin: Link };
  projects: Project[];
  work: Job[];
  education: { school: string; degree: string; dates: string };
  certification: string;
  interests: string[];
  /** A song to recommend. Fill in all three, or leave all three empty to offer the soundtrack. */
  pick: { title: string; artist: string; /** from Spotify: Share, then Copy Song Link */ link: string };
  soundtrack: Link;
}

export const content: Content = {
  name: 'Ayush Nair',
  intro: 'Math student at the University of Waterloo. Software engineer with two co-op terms at Sun Life. Joining Super.com as a software engineering intern in January 2027.',
  resume: '/Ayush_Nair_Resume.pdf',
  links: {
    github: { label: 'GitHub', url: 'https://github.com/ayushnair2' },
    linkedin: { label: 'LinkedIn', url: 'https://www.linkedin.com/in/ayush-v-nair/' },
  },
  projects: [
    {
      id: 'trade',
      name: 'Trade Superstars',
      text: 'A pixel-art trading game where athletes are the stocks. It teaches investing through simulated trades, with short tips after a purchase.',
      stack: ['React', 'FastAPI', 'PostgreSQL', 'Redis'],
      repo: 'https://github.com/ayushnair2/Trade-Superstars',
    },
    {
      id: 'gridiron',
      name: 'Gridiron Warehouse',
      text: 'An NFL data pipeline and dashboard. It loads play-by-play and roster data into Snowflake, models it with dbt and shows it in Streamlit.',
      stack: ['Python', 'Snowflake', 'dbt', 'Streamlit'],
      repo: 'https://github.com/ayushnair2/Gridiron-Warehouse',
    },
    {
      id: 'teachly',
      name: 'Teachly',
      text: 'An AI coding tutor that asks guiding questions instead of giving answers. Built with teammates at Hack the 6ix.',
      stack: ['Next.js', 'React', 'FastAPI', 'Pyodide'],
      repo: 'https://github.com/ayushnair2/Teachly',
    },
    {
      id: 'minewatch',
      name: 'MineWatch',
      text: 'A map that ranks Canadian mine sites by ecological risk, using simulated sensor data.',
      stack: ['React', 'Mapbox', 'Python'],
    },
  ],
  work: [
    { org: 'Super.com', city: 'Toronto', role: 'Incoming Software Engineering Intern', dates: 'January to April 2027' },
    { org: 'Sun Life', city: 'Toronto', role: 'Associate Software Engineer (AI)', dates: 'May to August 2026', text: 'Built data pipelines and tools for AI agents.' },
    { org: 'Sun Life', city: 'Toronto', role: 'Associate Software Engineer (Full-Stack)', dates: 'September to December 2025', text: 'Built document Q&A and interface features for internal tools.' },
  ],
  education: { school: 'University of Waterloo', degree: 'Bachelor of Mathematics (Honours)', dates: 'September 2024 to April 2029' },
  certification: 'AWS Certified Solutions Architect, Associate',
  interests: ['Marathon running', 'Sports analytics', 'Statistics'],
  pick: { title: '', artist: '', link: '' },
  /** Offered when there is no pick. Checked on Spotify: by ConcernedApe, 2016, 70 songs. */
  soundtrack: { label: 'Stardew Valley (Original Game Soundtrack)', url: 'https://open.spotify.com/album/0swXkrnGm7RP1BIHiqV8Jk' },
};

/** The five village places, in menu order. */
export const places: Record<PlaceId, { name: string; about: string }> = {
  market: { name: 'Market', about: 'Projects' },
  workshop: { name: 'Workshop', about: 'Work experience' },
  post: { name: 'Post office', about: 'GitHub and LinkedIn' },
  cabin: { name: 'Cabin', about: 'Interests' },
  library: { name: 'Library', about: content.resume ? 'Resume' : 'Education' },
};
export const placeIds = Object.keys(places) as PlaceId[];

/** What the villagers say. */
export const lines = {
  greeting: (name: string) => `${name ? `Hey ${name}, welcome!` : 'Hey, welcome!'} Projects are at the market and work experience is at the workshop. Sam has some music for you.`,
  pick: (song: string, artist: string) => `Ayush's pick right now is ${song} by ${artist}. Want to hear it?`,
  noPick: 'Want to hear some classic valley music?',
};
