import { TechCategory } from "@prisma/client";

export interface RepoFileInput {
  path: string;
  content?: string;
}

export interface DetectedTech {
  name: string;
  slug: string;
  category: TechCategory;
  evidenceSource: string;
}

const EXTENSION_RULES: Array<{
  ext: string[];
  name: string;
  slug: string;
  category: TechCategory;
}> = [
  { ext: [".ts", ".tsx"], name: "TypeScript", slug: "typescript", category: TechCategory.LANGUAGE },
  { ext: [".js", ".jsx", ".mjs", ".cjs"], name: "JavaScript", slug: "javascript", category: TechCategory.LANGUAGE },
  { ext: [".py"], name: "Python", slug: "python", category: TechCategory.LANGUAGE },
  { ext: [".java"], name: "Java", slug: "java", category: TechCategory.LANGUAGE },
  { ext: [".c", ".h"], name: "C", slug: "c", category: TechCategory.LANGUAGE },
  { ext: [".cpp", ".cc", ".cxx", ".hpp"], name: "C++", slug: "cpp", category: TechCategory.LANGUAGE },
  { ext: [".cs"], name: "C#", slug: "csharp", category: TechCategory.LANGUAGE },
  { ext: [".go"], name: "Go", slug: "go", category: TechCategory.LANGUAGE },
  { ext: [".rs"], name: "Rust", slug: "rust", category: TechCategory.LANGUAGE },
  { ext: [".php"], name: "PHP", slug: "php", category: TechCategory.LANGUAGE },
  { ext: [".rb"], name: "Ruby", slug: "ruby", category: TechCategory.LANGUAGE },
  { ext: [".dart"], name: "Dart", slug: "dart", category: TechCategory.LANGUAGE },
  { ext: [".kt", ".kts"], name: "Kotlin", slug: "kotlin", category: TechCategory.LANGUAGE },
  { ext: [".swift"], name: "Swift", slug: "swift", category: TechCategory.LANGUAGE },
  { ext: [".html", ".htm"], name: "HTML", slug: "html", category: TechCategory.LANGUAGE },
  { ext: [".css"], name: "CSS", slug: "css", category: TechCategory.LANGUAGE },
  { ext: [".scss", ".sass"], name: "Sass", slug: "sass", category: TechCategory.STYLING },
];

const NPM_PACKAGE_RULES: Array<{
  pkg: string;
  name: string;
  slug: string;
  category: TechCategory;
}> = [
  { pkg: "react", name: "React", slug: "react", category: TechCategory.FRONTEND },
  { pkg: "next", name: "Next.js", slug: "nextjs", category: TechCategory.FRONTEND },
  { pkg: "vue", name: "Vue.js", slug: "vuejs", category: TechCategory.FRONTEND },
  { pkg: "@angular/core", name: "Angular", slug: "angular", category: TechCategory.FRONTEND },
  { pkg: "svelte", name: "Svelte", slug: "svelte", category: TechCategory.FRONTEND },
  { pkg: "express", name: "Express.js", slug: "expressjs", category: TechCategory.BACKEND },
  { pkg: "@nestjs/core", name: "NestJS", slug: "nestjs", category: TechCategory.BACKEND },
  { pkg: "tailwindcss", name: "Tailwind CSS", slug: "tailwindcss", category: TechCategory.STYLING },
  { pkg: "bootstrap", name: "Bootstrap", slug: "bootstrap", category: TechCategory.STYLING },
  { pkg: "@mui/material", name: "Material UI", slug: "material-ui", category: TechCategory.STYLING },
  { pkg: "sass", name: "Sass", slug: "sass", category: TechCategory.STYLING },
  { pkg: "vite", name: "Vite", slug: "vite", category: TechCategory.TOOL },
  { pkg: "webpack", name: "Webpack", slug: "webpack", category: TechCategory.TOOL },
  { pkg: "pg", name: "PostgreSQL", slug: "postgresql", category: TechCategory.DATABASE },
  { pkg: "mysql2", name: "MySQL", slug: "mysql", category: TechCategory.DATABASE },
  { pkg: "mongoose", name: "MongoDB", slug: "mongodb", category: TechCategory.DATABASE },
  { pkg: "mongodb", name: "MongoDB", slug: "mongodb", category: TechCategory.DATABASE },
  { pkg: "sqlite3", name: "SQLite", slug: "sqlite", category: TechCategory.DATABASE },
  { pkg: "better-sqlite3", name: "SQLite", slug: "sqlite", category: TechCategory.DATABASE },
  { pkg: "redis", name: "Redis", slug: "redis", category: TechCategory.DATABASE },
  { pkg: "ioredis", name: "Redis", slug: "redis", category: TechCategory.DATABASE },
  { pkg: "firebase", name: "Firebase", slug: "firebase", category: TechCategory.DATABASE },
  { pkg: "@supabase/supabase-js", name: "Supabase", slug: "supabase", category: TechCategory.DATABASE },
  { pkg: "typescript", name: "TypeScript", slug: "typescript", category: TechCategory.LANGUAGE },
];

const PYTHON_PACKAGE_RULES: Array<{
  pattern: RegExp;
  name: string;
  slug: string;
  category: TechCategory;
}> = [
  { pattern: /\bdjango\b/i, name: "Django", slug: "django", category: TechCategory.BACKEND },
  { pattern: /\bflask\b/i, name: "Flask", slug: "flask", category: TechCategory.BACKEND },
  { pattern: /\bfastapi\b/i, name: "FastAPI", slug: "fastapi", category: TechCategory.BACKEND },
  { pattern: /\bpsycopg2|asyncpg|psycopg\b/i, name: "PostgreSQL", slug: "postgresql", category: TechCategory.DATABASE },
  { pattern: /\bpymysql|mysqlclient\b/i, name: "MySQL", slug: "mysql", category: TechCategory.DATABASE },
  { pattern: /\bpymongo\b/i, name: "MongoDB", slug: "mongodb", category: TechCategory.DATABASE },
  { pattern: /\bredis\b/i, name: "Redis", slug: "redis", category: TechCategory.DATABASE },
];

export function detectTechnologiesFromFiles(
  files: RepoFileInput[]
): DetectedTech[] {
  const detected = new Map<string, DetectedTech>();

  const add = (tech: DetectedTech) => {
    if (!detected.has(tech.slug)) {
      detected.set(tech.slug, tech);
    }
  };

  for (const file of files) {
    const lowerPath = file.path.toLowerCase();
    const baseName = lowerPath.split("/").pop() ?? lowerPath;

    // 1. Source file extension rules
    for (const rule of EXTENSION_RULES) {
      if (rule.ext.some((e) => lowerPath.endsWith(e))) {
        const matchedExt = rule.ext.find((e) => lowerPath.endsWith(e)) ?? "";
        add({
          name: rule.name,
          slug: rule.slug,
          category: rule.category,
          evidenceSource: `Source file (${matchedExt})`,
        });
      }
    }

    if (lowerPath.endsWith(".module.css")) {
      add({
        name: "CSS Modules",
        slug: "css-modules",
        category: TechCategory.STYLING,
        evidenceSource: "Source file (.module.css)",
      });
    }

    // 2. Manifest & config file rules
    if (baseName === "package.json" && file.content) {
      add({
        name: "Node.js",
        slug: "nodejs",
        category: TechCategory.BACKEND,
        evidenceSource: "Manifest (package.json)",
      });
      try {
        const pkg = JSON.parse(file.content) as {
          dependencies?: Record<string, string>;
          devDependencies?: Record<string, string>;
        };
        const allDeps = {
          ...(pkg.dependencies ?? {}),
          ...(pkg.devDependencies ?? {}),
        };
        for (const rule of NPM_PACKAGE_RULES) {
          if (Object.prototype.hasOwnProperty.call(allDeps, rule.pkg)) {
            add({
              name: rule.name,
              slug: rule.slug,
              category: rule.category,
              evidenceSource: `package.json (dependency: ${rule.pkg})`,
            });
          }
        }
      } catch {
        // Ignore malformed package.json
      }
    }

    if (
      (baseName === "requirements.txt" ||
        baseName === "pyproject.toml" ||
        baseName === "pipfile") &&
      file.content
    ) {
      add({
        name: "Python",
        slug: "python",
        category: TechCategory.LANGUAGE,
        evidenceSource: `Manifest (${baseName})`,
      });
      for (const rule of PYTHON_PACKAGE_RULES) {
        if (rule.pattern.test(file.content)) {
          add({
            name: rule.name,
            slug: rule.slug,
            category: rule.category,
            evidenceSource: `${baseName} (dependency match)`,
          });
        }
      }
    }

    if (baseName === "pom.xml") {
      add({
        name: "Maven",
        slug: "maven",
        category: TechCategory.TOOL,
        evidenceSource: "Build file (pom.xml)",
      });
      add({
        name: "Java",
        slug: "java",
        category: TechCategory.LANGUAGE,
        evidenceSource: "Build file (pom.xml)",
      });
      if (file.content?.toLowerCase().includes("spring-boot")) {
        add({
          name: "Spring Boot",
          slug: "spring-boot",
          category: TechCategory.BACKEND,
          evidenceSource: "pom.xml (spring-boot)",
        });
      }
    }

    if (baseName === "build.gradle" || baseName === "build.gradle.kts") {
      add({
        name: "Gradle",
        slug: "gradle",
        category: TechCategory.TOOL,
        evidenceSource: `Build file (${baseName})`,
      });
      if (file.content?.toLowerCase().includes("spring-boot")) {
        add({
          name: "Spring Boot",
          slug: "spring-boot",
          category: TechCategory.BACKEND,
          evidenceSource: `${baseName} (spring-boot)`,
        });
      }
    }

    if (baseName === "go.mod") {
      add({
        name: "Go",
        slug: "go",
        category: TechCategory.LANGUAGE,
        evidenceSource: "Manifest (go.mod)",
      });
    }

    if (baseName === "cargo.toml") {
      add({
        name: "Rust",
        slug: "rust",
        category: TechCategory.LANGUAGE,
        evidenceSource: "Manifest (Cargo.toml)",
      });
    }

    if (baseName === "composer.json") {
      add({
        name: "PHP",
        slug: "php",
        category: TechCategory.LANGUAGE,
        evidenceSource: "Manifest (composer.json)",
      });
      if (file.content?.toLowerCase().includes("laravel/framework")) {
        add({
          name: "Laravel",
          slug: "laravel",
          category: TechCategory.BACKEND,
          evidenceSource: "composer.json (laravel/framework)",
        });
      }
    }

    if (baseName === "pubspec.yaml") {
      add({
        name: "Dart",
        slug: "dart",
        category: TechCategory.LANGUAGE,
        evidenceSource: "Manifest (pubspec.yaml)",
      });
      if (file.content?.toLowerCase().includes("flutter")) {
        add({
          name: "Flutter",
          slug: "flutter",
          category: TechCategory.FRONTEND,
          evidenceSource: "pubspec.yaml (flutter)",
        });
      }
    }

    if (baseName === "dockerfile" || baseName.startsWith("dockerfile.")) {
      add({
        name: "Docker",
        slug: "docker",
        category: TechCategory.TOOL,
        evidenceSource: `Containerfile (${baseName})`,
      });
    }

    if (lowerPath.includes(".github/workflows/")) {
      add({
        name: "GitHub Actions",
        slug: "github-actions",
        category: TechCategory.TOOL,
        evidenceSource: "CI config (.github/workflows)",
      });
    }

    if (lowerPath.endsWith(".csproj") && file.content?.includes("Microsoft.AspNetCore")) {
      add({
        name: "ASP.NET Core",
        slug: "aspnet-core",
        category: TechCategory.BACKEND,
        evidenceSource: "Project file (.csproj)",
      });
    }
  }

  return Array.from(detected.values());
}
