import { describe, expect, it } from "vitest";
import { detectTechnologiesFromFiles } from "@/lib/tech-detector";

describe("Deterministic Technology-Stack Detector", () => {
  it("detects Next.js, React, TypeScript, Tailwind CSS, and PostgreSQL from package.json and files", () => {
    const detected = detectTechnologiesFromFiles([
      {
        path: "package.json",
        content: JSON.stringify({
          dependencies: {
            next: "16.5.3",
            react: "19.0.0",
            pg: "^8.11.0",
          },
          devDependencies: {
            typescript: "^5.0.0",
            tailwindcss: "^4.0.0",
          },
        }),
      },
      { path: "src/app/page.tsx" },
      { path: "Dockerfile", content: "FROM node:22-alpine" },
    ]);

    const names = detected.map((d) => d.name);
    expect(names).toContain("Next.js");
    expect(names).toContain("React");
    expect(names).toContain("TypeScript");
    expect(names).toContain("Tailwind CSS");
    expect(names).toContain("PostgreSQL");
    expect(names).toContain("Docker");
    expect(names).toContain("Node.js");
  });

  it("detects Python/FastAPI, Java/Spring Boot, and Flutter from manifests", () => {
    const py = detectTechnologiesFromFiles([
      { path: "requirements.txt", content: "fastapi==0.115.0\npsycopg2-binary" },
    ]);
    expect(py.map((t) => t.name)).toEqual(
      expect.arrayContaining(["Python", "FastAPI", "PostgreSQL"])
    );

    const java = detectTechnologiesFromFiles([
      { path: "pom.xml", content: "<artifactId>spring-boot-starter-web</artifactId>" },
    ]);
    expect(java.map((t) => t.name)).toEqual(
      expect.arrayContaining(["Java", "Maven", "Spring Boot"])
    );

    const dart = detectTechnologiesFromFiles([
      { path: "pubspec.yaml", content: "dependencies:\n  flutter:\n    sdk: flutter" },
    ]);
    expect(dart.map((t) => t.name)).toEqual(
      expect.arrayContaining(["Dart", "Flutter"])
    );
  });
});
