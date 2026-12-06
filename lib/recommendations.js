export const roleCatalog = [
  {
    id: "frontend-developer",
    title: "Frontend Developer",
    description: "Build clear, responsive experiences for the web.",
    skills: ["JavaScript", "TypeScript", "React", "Next.js", "HTML", "CSS"],
  },
  {
    id: "backend-developer",
    title: "Backend Developer",
    description: "Create the APIs and services that power products.",
    skills: ["Node.js", "Python", "Java", "SQL", "REST APIs", "Docker"],
  },
  {
    id: "data-analyst",
    title: "Data Analyst",
    description: "Turn raw data into practical answers for teams.",
    skills: ["Python", "SQL", "Excel", "Tableau", "Power BI", "Statistics"],
  },
  {
    id: "machine-learning-engineer",
    title: "Machine Learning Engineer",
    description: "Shape intelligent tools with data and machine learning.",
    skills: ["Python", "Machine Learning", "TensorFlow", "PyTorch", "NLP", "SQL"],
  },
  {
    id: "ux-ui-designer",
    title: "UX/UI Designer",
    description: "Make digital products easier and more enjoyable to use.",
    skills: ["Figma", "UX Design", "UI Design", "User Research", "Prototyping", "Adobe XD"],
  },
  {
    id: "product-manager",
    title: "Product Manager",
    description: "Bring people together to build the right product next.",
    skills: ["Product Management", "Agile", "Roadmapping", "Analytics", "Communication", "SQL"],
  },
];

export function recommendRoles(skills) {
  const normalizedSkills = new Set(skills.map((skill) => skill.trim().toLowerCase()).filter(Boolean));

  return roleCatalog
    .map((role) => {
      const matchedSkills = role.skills.filter((skill) => normalizedSkills.has(skill.toLowerCase()));
      return {
        ...role,
        matchedSkills,
        score: Math.round((matchedSkills.length / role.skills.length) * 100),
      };
    })
    .filter((role) => role.score > 0)
    .sort((first, second) => second.score - first.score)
    .slice(0, 3);
}
