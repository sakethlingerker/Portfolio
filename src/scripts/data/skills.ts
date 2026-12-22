/**
 * Centralized Technical Skills & Systems Atlas Data Model
 * Single Source of Truth for both Home (Technical Focus) and About (Systems Atlas) pages.
 */

export type SkillTier = "core" | "foundational";

export interface TechnologyItem {
  name: string;
  icon: string;
  tier: SkillTier;
}

export interface ProjectProofLink {
  id: string;
  title: string;
  role: string;
}

export interface DomainConnection {
  targetId: string;
  targetName: string;
  targetIndex: string;
  relationship: string;
}

export interface SkillCategory {
  id: string;
  index: string;
  coordinate: string;
  name: string;
  subtitle: string;
  count: number;
  description: string;
  technologies: TechnologyItem[];
  proofs: ProjectProofLink[];
  connections: DomainConnection[];
}

export const skillsData: SkillCategory[] = [
  {
    id: "full-stack-systems",
    index: "01",
    coordinate: "DOMAIN 01 // INTERFACE & BACKEND CONTRACTS",
    name: "Full-Stack Systems",
    subtitle: "Backend Services & Clean Contracts",
    count: 6,
    description:
      "Building complete applications with dependable backend services, clear API contracts, and responsive interfaces.",
    technologies: [
      { name: "Python", icon: "devicon-python-plain", tier: "core" },
      { name: "FastAPI", icon: "devicon-fastapi-plain", tier: "core" },
      { name: "REST APIs", icon: "fas fa-network-wired", tier: "core" },
      { name: "Java", icon: "devicon-java-plain", tier: "foundational" },
      { name: "Node.js", icon: "devicon-nodejs-plain", tier: "foundational" },
      { name: "Express", icon: "devicon-express-original", tier: "foundational" },
    ],
    proofs: [
      {
        id: "smart_feedback",
        title: "Smart Feedback Collection & Analysis System",
        role: "Flask backend, CRUD APIs & analytics dashboard",
      },
      {
        id: "cloudcast",
        title: "Cloudcast Weather App",
        role: "Responsive client UI & live weather API integration",
      },
    ],
    connections: [
      {
        targetId: "data-storage",
        targetName: "Data & Storage",
        targetIndex: "03",
        relationship: "Exchanges structured records, schema models, and transactional queries with databases.",
      },
      {
        targetId: "applied-ai-retrieval",
        targetName: "Applied AI & Retrieval",
        targetIndex: "02",
        relationship: "Integrates AI inference endpoints, streaming responses, and vector query controllers.",
      },
      {
        targetId: "cloud-mlops",
        targetName: "Cloud & MLOps",
        targetIndex: "04",
        relationship: "Containerized with Docker and continuously deployed to AWS cloud infrastructure via CI/CD.",
      },
    ],
  },
  {
    id: "applied-ai-retrieval",
    index: "02",
    coordinate: "DOMAIN 02 // MACHINE LEARNING & GROUNDED GENERATION",
    name: "Applied AI & Retrieval",
    subtitle: "Machine Learning & Grounded Generation",
    count: 7,
    description:
      "Developing practical AI applications using machine learning, retrieval pipelines, embedding search, and grounded response generation.",
    technologies: [
      { name: "PyTorch", icon: "devicon-pytorch-original", tier: "core" },
      { name: "LangChain", icon: "fas fa-link", tier: "core" },
      { name: "FAISS", icon: "fas fa-bolt", tier: "core" },
      { name: "Sentence-Transformers", icon: "fas fa-cubes", tier: "core" },
      { name: "Scikit-learn", icon: "devicon-python-plain", tier: "core" },
      { name: "TensorFlow", icon: "devicon-tensorflow-original", tier: "foundational" },
      { name: "Hugging Face", icon: "fas fa-robot", tier: "foundational" },
    ],
    proofs: [
      {
        id: "enterprise_rag",
        title: "Enterprise-Ready RAG Agent",
        role: "FAISS retrieval & page-cited LLM answers",
      },
      {
        id: "ats_resume",
        title: "ATS Resume Expert Pro",
        role: "Semantic JD matching & Gemini evaluation workflow",
      },
      {
        id: "polyglot",
        title: "Polyglot AI – Language Detection System",
        role: "NLP classification & multilingual inference pipeline",
      },
    ],
    connections: [
      {
        targetId: "data-storage",
        targetName: "Data & Storage",
        targetIndex: "03",
        relationship: "Supplies document embeddings, dense vector indices, and preprocessed analytical matrices.",
      },
      {
        targetId: "full-stack-systems",
        targetName: "Full-Stack Systems",
        targetIndex: "01",
        relationship: "Exposes verified generation APIs, agentic orchestration, and speech/vision inference layers.",
      },
      {
        targetId: "cloud-mlops",
        targetName: "Cloud & MLOps",
        targetIndex: "04",
        relationship: "Packaged for reproducible cloud deployment, GPU-accelerated runners, and model monitoring.",
      },
    ],
  },
  {
    id: "data-storage",
    index: "03",
    coordinate: "DOMAIN 03 // RELATIONAL, NOSQL & ANALYTICAL PIPELINES",
    name: "Data & Storage",
    subtitle: "Relational, NoSQL & Analytical Pipelines",
    count: 6,
    description: "Working with structured data, databases, processing workflows, and information retrieval.",
    technologies: [
      { name: "PostgreSQL", icon: "devicon-postgresql-plain", tier: "core" },
      { name: "MySQL", icon: "devicon-mysql-plain", tier: "core" },
      { name: "Pandas", icon: "devicon-pandas-plain", tier: "core" },
      { name: "NumPy", icon: "devicon-numpy-plain", tier: "core" },
      { name: "MongoDB", icon: "devicon-mongodb-plain", tier: "foundational" },
      { name: "SQL Server", icon: "devicon-microsoftsqlserver-plain", tier: "foundational" },
    ],
    proofs: [
      {
        id: "clearview",
        title: "ClearView – Air Quality Insights",
        role: "Environmental time-series cleaning & feature analytics",
      },
      {
        id: "flight_fare",
        title: "Real-Time Flight Fare Prediction",
        role: "Tabular feature engineering & regression pipeline",
      },
    ],
    connections: [
      {
        targetId: "full-stack-systems",
        targetName: "Full-Stack Systems",
        targetIndex: "01",
        relationship: "Provides transactional integrity, schema normalization, and low-latency indexed queries.",
      },
      {
        targetId: "applied-ai-retrieval",
        targetName: "Applied AI & Retrieval",
        targetIndex: "02",
        relationship: "Powers vector stores and structured knowledge repositories for grounded RAG lookups.",
      },
      {
        targetId: "cloud-mlops",
        targetName: "Cloud & MLOps",
        targetIndex: "04",
        relationship: "Managed via cloud-native volume persistence, automated snapshots, and environment provisioning.",
      },
    ],
  },
  {
    id: "cloud-mlops",
    index: "04",
    coordinate: "DOMAIN 04 // CONTAINERIZATION, CLOUD & CI/CD",
    name: "Cloud & MLOps",
    subtitle: "Containerization, Cloud Infrastructure & CI/CD",
    count: 7,
    description: "Working with containerization, cloud infrastructure, automated delivery, and deployment workflows.",
    technologies: [
      { name: "Docker", icon: "devicon-docker-plain", tier: "core" },
      { name: "AWS EC2 / ECR", icon: "fab fa-aws", tier: "core" },
      { name: "GitHub Actions", icon: "devicon-githubactions-plain", tier: "core" },
      { name: "Git", icon: "devicon-git-plain", tier: "core" },
      { name: "Linux", icon: "devicon-linux-plain", tier: "core" },
      { name: "Streamlit", icon: "devicon-streamlit-plain", tier: "foundational" },
      { name: "Postman", icon: "devicon-postman-plain", tier: "foundational" },
    ],
    proofs: [
      {
        id: "mlops",
        title: "Vehicle Insurance MLOps Pipeline",
        role: "Dockerized training, S3 registry, CI/CD & AWS EC2/ECR",
      },
      {
        id: "enterprise_rag",
        title: "Enterprise-Ready RAG Agent",
        role: "Production Streamlit deployment & environment secrets",
      },
    ],
    connections: [
      {
        targetId: "full-stack-systems",
        targetName: "Full-Stack Systems",
        targetIndex: "01",
        relationship: "Standardizes development runtime via Docker containers and executes automated build testing.",
      },
      {
        targetId: "applied-ai-retrieval",
        targetName: "Applied AI & Retrieval",
        targetIndex: "02",
        relationship: "Provisions cloud compute instances on AWS and runs end-to-end model evaluation pipelines.",
      },
      {
        targetId: "data-storage",
        targetName: "Data & Storage",
        targetIndex: "03",
        relationship: "Configures secure database networking, containerized DB instances, and migration automation.",
      },
    ],
  },
];
