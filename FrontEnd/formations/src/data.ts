import type { Application, Formation, Program, Season, Student } from './types';

export const formations: Formation[] = [
  {
    id: 1, slug: 'arduino-embedded-systems', title: 'Arduino & Embedded Systems', category: 'Electronics', level: 'Beginner',
    tags: ['Arduino', 'Programming', 'Hardware'], description: 'Bring electronic ideas to life with your first microcontroller projects.',
    longDescription: 'Start with the foundations of electronics and programming, then use Arduino to build interactive projects. You will learn by wiring real components, writing code, testing ideas and troubleshooting your own circuits.',
    image: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=85',
    video: 'https://www.youtube.com/watch?v=5v5v9p8Xy4w', hours: 25, weeks: 7, price: 18000, programId: 1, featured: true,
    outcomes: ['Understand voltage, current and basic components', 'Program Arduino boards and read sensor data', 'Build a working mini automation project'],
    curriculum: [{ title: 'Electronics foundations', hours: 5 }, { title: 'Arduino and programming basics', hours: 7 }, { title: 'Sensors, motors and displays', hours: 8 }, { title: 'Build and present a project', hours: 5 }],
  },
  {
    id: 2, slug: 'electronics-circuits-lab', title: 'Electronics & Circuit Design', category: 'Electronics', level: 'Beginner',
    tags: ['Circuits', 'Soldering', 'Components'], description: 'Understand how circuits work and learn to build them with confidence.',
    longDescription: 'A practical introduction to electronic components, circuit analysis and prototyping. Learn to read diagrams, use measuring instruments and assemble reliable circuits on a breadboard and PCB.',
    image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=85',
    hours: 20, weeks: 6, price: 15000, programId: 1, outcomes: ['Identify common electronic components', 'Read simple circuit diagrams', 'Measure and troubleshoot circuits'],
    curriculum: [{ title: 'Components and safety', hours: 4 }, { title: 'Series and parallel circuits', hours: 6 }, { title: 'Measurement and troubleshooting', hours: 5 }, { title: 'Practical circuit project', hours: 5 }],
  },
  {
    id: 3, slug: 'robotics-automation', title: 'Robotics & Automation', category: 'Robotics', level: 'Intermediate',
    tags: ['Robotics', 'Sensors', 'Motors'], description: 'Design, assemble and program a robot that can sense its environment.',
    longDescription: 'Explore the relationship between mechanics, electronics and code. Build a mobile robot, integrate sensors and actuators, and develop the logic that lets it react to its surroundings.',
    image: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?auto=format&fit=crop&w=1200&q=85',
    hours: 32, weeks: 8, price: 26000, programId: 2, featured: true, outcomes: ['Understand robot structure and movement', 'Connect sensors and motor drivers', 'Program autonomous behaviours'],
    curriculum: [{ title: 'Robot anatomy and mechanics', hours: 6 }, { title: 'Motors and motor drivers', hours: 8 }, { title: 'Sensors and navigation', hours: 8 }, { title: 'Autonomous robot challenge', hours: 10 }],
  },
  {
    id: 4, slug: 'web-development-foundations', title: 'Web Development Foundations', category: 'Programming', level: 'Beginner',
    tags: ['HTML', 'CSS', 'JavaScript'], description: 'Create your first responsive websites and understand how the web works.',
    longDescription: 'Learn the essential building blocks of the web through guided projects. From your first HTML page to responsive layouts and interactive JavaScript, you will finish with a portfolio-ready mini website.',
    image: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=85',
    hours: 30, weeks: 8, price: 22000, outcomes: ['Structure pages with HTML', 'Style responsive layouts with CSS', 'Add interaction with JavaScript'],
    curriculum: [{ title: 'How the web works and HTML', hours: 7 }, { title: 'CSS and responsive design', hours: 9 }, { title: 'JavaScript fundamentals', hours: 9 }, { title: 'Build a personal website', hours: 5 }],
  },
  {
    id: 5, slug: '3d-design-printing', title: '3D Design & Printing', category: 'Design', level: 'Beginner',
    tags: ['3D', 'CAD', 'Prototyping'], description: 'Turn digital models into real objects using 3D design and printing.',
    longDescription: 'Discover the complete 3D creation workflow: sketching, modelling, preparing a model for printing and evaluating the finished part. No prior CAD experience is required.',
    image: 'https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?auto=format&fit=crop&w=1200&q=85',
    hours: 18, weeks: 5, price: 16000, outcomes: ['Navigate a beginner-friendly CAD workflow', 'Create printable 3D models', 'Prepare and inspect a 3D print'],
    curriculum: [{ title: '3D design principles', hours: 4 }, { title: 'Modelling and dimensions', hours: 7 }, { title: 'Slicing and print preparation', hours: 3 }, { title: 'Print a personal project', hours: 4 }],
  },
  {
    id: 6, slug: 'stm32-microcontrollers', title: 'STM32 Microcontrollers', category: 'Electronics', level: 'Advanced',
    tags: ['STM32', 'C Programming', 'Embedded'], description: 'Move beyond the basics and develop embedded applications with STM32.',
    longDescription: 'Work with a professional 32-bit microcontroller platform. Configure peripherals, write C firmware, use interrupts and timers, and build a structured embedded application.',
    image: 'https://images.unsplash.com/photo-1553406830-ef2513450d76?auto=format&fit=crop&w=1200&q=85',
    hours: 36, weeks: 9, price: 32000, programId: 1, outcomes: ['Configure STM32 GPIO and peripherals', 'Use timers, PWM and interrupts', 'Structure and debug embedded firmware'],
    curriculum: [{ title: 'Architecture and toolchain', hours: 6 }, { title: 'GPIO, timers and PWM', hours: 10 }, { title: 'Interrupts and communication', hours: 10 }, { title: 'Embedded application project', hours: 10 }],
  },
];

export const programs: Program[] = [
  { id: 1, title: 'Electronics & Embedded Systems', subtitle: 'From first circuit to intelligent devices', description: 'A progressive learning path through electronics, microcontrollers and embedded programming.', image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=85', formationIds: [2, 1, 6], price: 56000, level: 'Beginner → Advanced' },
  { id: 2, title: 'Robotics & Smart Systems', subtitle: 'Build machines that interact with the world', description: 'Combine mechanics, electronics and programming to create autonomous systems.', image: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?auto=format&fit=crop&w=1200&q=85', formationIds: [3], price: 26000, level: 'Intermediate' },
];

export const initialSeasons: Season[] = [
  { id: 1, name: 'Electronics — Winter 2026', formationId: 1, startsAt: '2026-11-21', endsAt: '2027-01-09', capacity: 12, enrolled: 10, status: 'Open' },
  { id: 2, name: 'Robotics — Winter 2026', formationId: 3, startsAt: '2026-11-28', endsAt: '2027-01-23', capacity: 10, enrolled: 10, status: 'Full' },
  { id: 3, name: 'Web Development — Winter 2026', formationId: 4, startsAt: '2026-12-05', endsAt: '2027-01-30', capacity: 14, enrolled: 6, status: 'Open' },
  { id: 4, name: 'STM32 — Spring 2027', formationId: 6, startsAt: '2027-03-06', endsAt: '2027-05-08', capacity: 8, enrolled: 0, status: 'Planning' },
];

export const initialStudents: Student[] = [
  { id: 1, name: 'Yasmine B.', email: 'yasmine.b@example.com', phone: '+213 555 12 34 56', joinedAt: '2026-09-14', activeEnrollments: 1 },
  { id: 2, name: 'Amine K.', email: 'amine.k@example.com', phone: '+213 661 23 45 67', joinedAt: '2026-09-18', activeEnrollments: 2 },
  { id: 3, name: 'Lina M.', email: 'lina.m@example.com', phone: '+213 770 34 56 78', joinedAt: '2026-10-02', activeEnrollments: 1 },
  { id: 4, name: 'Mohamed R.', email: 'mohamed.r@example.com', phone: '+213 550 45 67 89', joinedAt: '2026-10-12', activeEnrollments: 0 },
  { id: 5, name: 'Sarah A.', email: 'sarah.a@example.com', phone: '+213 667 56 78 90', joinedAt: '2026-10-22', activeEnrollments: 1 },
];

export const initialApplications: Application[] = [
  { id: 1001, studentId: 1, formationId: 1, seasonId: 1, createdAt: '2026-10-29', status: 'Payment pending', note: 'Confirmed interest during the first call.' },
  { id: 1002, studentId: 2, formationId: 3, seasonId: 2, createdAt: '2026-10-30', status: 'Selected', note: 'Asked to be contacted after 17:00.' },
  { id: 1003, studentId: 3, formationId: 4, seasonId: 3, createdAt: '2026-11-01', status: 'Contacted', note: '' },
  { id: 1004, studentId: 4, formationId: 1, seasonId: 1, createdAt: '2026-11-02', status: 'Pending review', note: '' },
  { id: 1005, studentId: 5, formationId: 4, seasonId: 3, createdAt: '2026-11-03', status: 'Confirmed', note: 'Cash payment received at reception.' },
];
