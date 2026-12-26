import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Role, TechCategory } from "@prisma/client";
import { ContributionCalendar } from "@/components/shared/ContributionCalendar";
import { RepositoryCard } from "@/components/shared/RepositoryCard";
import { TechnologyTag } from "@/components/shared/TechnologyTag";
import { AppHeader } from "@/components/shared/AppHeader";
import LoginPage from "@/app/login/page";

describe("CAMPUSGIT UI Components", () => {
  it("renders TechnologyTag with evidence tooltip", () => {
    render(
      <TechnologyTag
        name="Next.js"
        category={TechCategory.FRONTEND}
        evidenceSource="package.json (dependency: next)"
      />
    );
    const badge = screen.getByText("Next.js");
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveAttribute(
      "title",
      "Evidence: package.json (dependency: next)"
    );
  });

  it("renders RepositoryCard with GitHub link and tags", () => {
    render(
      <RepositoryCard
        repo={{
          id: "repo-1",
          name: "campus-portal",
          fullName: "student/campus-portal",
          description: "College portal project",
          htmlUrl: "https://github.com/student/campus-portal",
          language: "TypeScript",
          isPrivate: false,
          starsCount: 5,
          forksCount: 1,
          pushedAt: "2026-12-20T00:00:00.000Z",
          technologies: [
            {
              evidenceSource: "package.json",
              technologyTag: {
                id: "t1",
                name: "React",
                category: TechCategory.FRONTEND,
              },
            },
          ],
        }}
      />
    );
    expect(screen.getByText("campus-portal")).toBeInTheDocument();
    expect(screen.getByText("React")).toBeInTheDocument();
    expect(screen.getByText(/View Repository/i)).toHaveAttribute(
      "href",
      "https://github.com/student/campus-portal"
    );
  });

  it("renders ContributionCalendar and shows sync error distinction", () => {
    render(
      <ContributionCalendar
        connected={true}
        status="CONNECTED"
        lastSyncAt="2026-12-25T10:00:00.000Z"
        lastSyncError="GitHub API rate limit reached"
        historyCoverageStart="2026-01-01T00:00:00.000Z"
        days={[]}
      />
    );
    expect(
      screen.getByText(/Missing days do not indicate student absence/i)
    ).toBeInTheDocument();
  });

  it("renders LoginPage with RGMCET branding and password visibility toggle", () => {
    render(<LoginPage />);
    expect(
      screen.getAllByText(
        /RAJEEV GANDHI MEMORIAL COLLEGE OF ENGINEERING & TECHNOLOGY/i
      ).length
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(/\(AUTONOMOUS\)/i).length).toBeGreaterThan(0);
    const pwdInput = screen.getByLabelText("Password") as HTMLInputElement;
    expect(pwdInput.type).toBe("password");
    fireEvent.click(screen.getByLabelText("Show password"));
    expect(pwdInput.type).toBe("text");
  });

  it("renders AppHeader with official RGMCET logo and Autonomous banner", () => {
    render(
      <AppHeader
        user={{
          name: "Principal",
          email: "principal@rgmcet.edu.in",
          role: Role.PRINCIPAL,
        }}
      />
    );
    expect(
      screen.getByText(
        /RAJEEV GANDHI MEMORIAL COLLEGE OF ENGINEERING & TECHNOLOGY/i
      )
    ).toBeInTheDocument();
    expect(screen.getByText("(AUTONOMOUS)")).toBeInTheDocument();
    expect(screen.getByAltText("RGMCET Official Logo")).toBeInTheDocument();
  });
});
