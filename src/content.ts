/**
 * Every fact on the site lives here. Home, Quick view, the project pages and the farm panels all read this file.
 * What the villagers say is in people.json, and each project's story is in its page under src/pages/projects/.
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
  /** Working live demo. Leave it out to show no link. label: when it is not "Live demo". note: what to know before opening it. */
  demo?: { url: string; label?: string; note?: string };
  /** true when it has a page of its own in src/pages/projects/. */
  page?: boolean;
}
export type PageId = Exclude<ProjectId, 'minewatch'>;
export interface SkillGroup { name: string; /** each skill, and the project pages that prove it */ skills: { name: string; proof: PageId[] }[] }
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
  race: { name: string; date: string };
  /** What is happening now. Change the date with the text. */
  now: { date: string; text: string };
  skills: SkillGroup[];
  /** From the resume, with no public project to show for them. */
  alsoUsed: string[];
  /** A song to recommend. Fill in all three, or leave all three empty to offer the soundtrack. */
  pick: { title: string; artist: string; /** from Spotify: Share, then Copy Song Link */ link: string };
  soundtrack: Link;
}

export const content: Content = {
  name: 'Ayush Nair',
  intro: 'Math student at the University of Waterloo. Software engineer with two co-op terms at Sun Life. Software engineering intern at Super.com, January to April 2027.',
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
      page: true,
      repo: 'https://github.com/ayushnair2/Trade-Superstars',
      demo: { url: 'https://trade-superstars.vercel.app', label: 'See the live market', note: 'Anyone can look. Trading needs an account.' },
    },
    {
      id: 'gridiron',
      name: 'Gridiron Warehouse',
      text: 'An NFL data pipeline and dashboard. It loads play-by-play and player data since 1999 into DuckDB, models it with dbt and shows it in Streamlit. It ran on Snowflake until December 2026.',
      stack: ['Python', 'DuckDB', 'dbt', 'Streamlit'],
      page: true,
      repo: 'https://github.com/ayushnair2/Gridiron-Warehouse',
      demo: { url: 'https://gridiron-warehouse.streamlit.app', note: 'It sleeps when nobody visits. If it asks, press the button to wake it and give it about a minute.' },
    },
    {
      id: 'teachly',
      name: 'Teachly',
      text: 'An AI coding tutor that asks guiding questions instead of giving answers. Built with teammates at Hack the 6ix.',
      stack: ['Next.js', 'React', 'FastAPI', 'Pyodide'],
      page: true,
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
    { org: 'Super.com', city: 'Toronto', role: 'Software Engineering Intern', dates: 'January to April 2027' },
    { org: 'Sun Life', city: 'Toronto', role: 'Associate Software Engineer (AI)', dates: 'May to August 2026', text: 'Built data pipelines and tools for AI agents.' },
    { org: 'Sun Life', city: 'Toronto', role: 'Associate Software Engineer (Full-Stack)', dates: 'September to December 2025', text: 'Built document Q&A and interface features for internal tools.' },
  ],
  education: { school: 'University of Waterloo', degree: 'Bachelor of Mathematics (Honours)', dates: 'September 2024 to April 2029' },
  certification: 'AWS Certified Solutions Architect, Associate',
  interests: ['Marathon running', 'Sports analytics', 'Statistics'],
  race: { name: 'Toronto Waterfront Marathon', date: 'October 18, 2026' },
  now: { date: 'January 2027', text: 'Software engineering intern at Super.com, January to April 2027. Building Trade Superstars and Gridiron Warehouse.' },
  skills: [
    { name: 'Languages', skills: [{ name: 'Python', proof: ['gridiron', 'trade', 'teachly'] }, { name: 'TypeScript', proof: ['teachly', 'trade'] }, { name: 'SQL', proof: ['gridiron'] }] },
    { name: 'Web', skills: [{ name: 'React', proof: ['trade', 'teachly'] }, { name: 'Next.js', proof: ['teachly'] }, { name: 'FastAPI', proof: ['trade', 'teachly'] }, { name: 'Streamlit', proof: ['gridiron'] }] },
    { name: 'Data', skills: [{ name: 'PostgreSQL', proof: ['trade'] }, { name: 'Redis', proof: ['trade'] }, { name: 'Snowflake', proof: ['gridiron'] }, { name: 'dbt', proof: ['gridiron'] }, { name: 'Airflow', proof: ['gridiron'] }] },
    { name: 'Tools', skills: [{ name: 'Docker', proof: ['gridiron', 'teachly'] }, { name: 'Git', proof: ['trade', 'gridiron', 'teachly'] }] },
  ],
  alsoUsed: ['Java', 'C++', 'MySQL', 'Node.js', 'Kubernetes', 'OpenShift', 'Rancher', 'Jenkins', 'AWS Lambda, S3 and Bedrock'],
  pick: { title: '', artist: '', link: '' },
  /** Offered when there is no pick. Checked on Spotify: by ConcernedApe, 2016, 70 songs. */
  soundtrack: { label: 'Stardew Valley (Original Game Soundtrack)', url: 'https://open.spotify.com/album/0swXkrnGm7RP1BIHiqV8Jk' },
};

/** The five village places, in menu order. The menu says what is inside, for visitors who do not know the village yet. */
export const places: Record<PlaceId, { name: string; about: string; menu: string }> = {
  market: { name: 'Market', about: 'Projects', menu: 'Projects' },
  workshop: { name: 'Workshop', about: 'Work experience', menu: 'Work' },
  library: { name: 'Library', about: content.resume ? 'Resume, education and skills' : 'Education and skills', menu: content.resume ? 'Resume' : 'Education' },
  cabin: { name: 'Cabin', about: 'Interests', menu: 'Interests' },
  post: { name: 'Post office', about: 'GitHub and LinkedIn', menu: 'Links' },
};
export const placeIds = Object.keys(places) as PlaceId[];

/** The address of a project's own page, from the name of its repo. */
export const projectPath = (project: Project) => `/projects/${project.name.toLowerCase().replaceAll(' ', '-')}`;
