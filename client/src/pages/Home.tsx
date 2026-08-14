import React, { useEffect, useState } from "react";
import { Button, Container, Icon } from "@homecode/ui";

import BackgroundCanvas from "../components/BackgroundCanvas/BackgroundCanvas";
import { useAuth } from "../stores/auth";
import shared from "../styles/shared.styl";
import { cn } from "../utils/cn";

import S from "./Home.styl";

const FEATURES = [
  {
    title: "A single feed of workflow runs",
    body: "See the latest GitHub Actions runs from your subscribed repositories in one feed — grouped by day, with status, duration, and a link back to GitHub.",
  },
  {
    title: "Personal and organization repos",
    body: "Filter by your account or organizations, then subscribe to repositories and individual workflows so you only track the CI that matters.",
  },
  {
    title: "Live updates and push notifications",
    body: "When MYGH is open, workflow updates arrive in real time over WebSocket. When it is closed, Web Push notifies you about build status changes.",
  },
];

const STEPS = [
  {
    title: "Sign in with GitHub",
    body: "One OAuth sign-in connects MYGH to the repositories you already have access to — nothing to install, no config files to maintain.",
  },
  {
    title: "Subscribe to repos and workflows",
    body: "Pick an owner, browse its repositories, and subscribe to a whole repo or just the individual workflows you want to follow.",
  },
  {
    title: "Get notified on every run",
    body: "MYGH tracks your subscriptions and tells you when a workflow run starts, finishes successfully, or fails.",
  },
];

const FAQ = [
  {
    question: "Does MYGH need access to my code?",
    answer:
      "MYGH signs you in through GitHub OAuth and asks for the repo, read:user and read:org scopes. GitHub requires the repo scope to read Actions data in private repositories. MYGH only reads repositories, workflows and workflow runs — it never clones, stores or changes your source code.",
  },
  {
    question: "Does it work with organization repositories?",
    answer:
      "Yes. MYGH lists the organizations you belong to, so you can switch between your personal account and any organization, and subscribe to their repositories and workflows just like your own.",
  },
  {
    question: "How do notifications work when the app is closed?",
    answer:
      "GitHub sends workflow run events to MYGH. If you have MYGH open in a tab, the update is delivered instantly over WebSocket. If no tab is connected, the same update is sent as a Web Push notification through the service worker, so you still get it when the app is closed.",
  },
  {
    question: "Which workflow events does MYGH notify me about?",
    answer:
      "Runs that start (queued or in progress), runs that complete successfully, and runs that fail. Notifications include the repository, workflow name and a link to the run on GitHub.",
  },
  {
    question: "Can I track only some workflows in a repository?",
    answer:
      "Yes. Subscriptions work at both levels: subscribe to a repository to follow all of its workflows, or subscribe to individual workflows to keep the feed focused on the pipelines you care about.",
  },
];

export default function Home() {
  const { login } = useAuth();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 0);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <main className={S.landing}>
      <BackgroundCanvas />

      <Container
        className={cn(shared.hero, S.hero)}
        vertical
        alignItemsCenter
        justifyContentCenter
      >
        <img className={S.heroLogo} src="/logo.png" alt="MYGH logo" />
        <h1 className={S.heroTitle}>GitHub Actions Monitor</h1>
        <p className={S.heroSubtitle}>
          Sign in to see the latest GitHub Actions runs across your repositories
        </p>
        <Button
          variant="primary"
          size="l"
          round
          onClick={login}
          prefixElem={<Icon type="github" />}
        >
          Sign in with GitHub
        </Button>
        <div className={cn(S.chevron, scrolled && S.hidden)} aria-hidden>
          <Icon type="chevronDown" size="l" />
        </div>
      </Container>

      <div className={S.content}>
        <section className={S.section} aria-labelledby="about-heading">
          <h2 id="about-heading" className={S.sectionTitle}>
            Monitor GitHub Actions in one place
          </h2>
          <p className={S.lead}>
            MYGH is a GitHub Actions monitor for developers and teams. Sign in
            with GitHub to watch CI across personal and organization
            repositories, subscribe to the workflows you care about, and get
            notified when runs start, finish, or fail.
          </p>
          <div className={S.cards}>
            {FEATURES.map(({ title, body }) => (
              <article className={S.card} key={title}>
                <h3 className={S.cardTitle}>{title}</h3>
                <p className={S.cardBody}>{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className={S.section} aria-labelledby="how-heading">
          <h2 id="how-heading" className={S.sectionTitle}>
            How MYGH works
          </h2>
          <p className={S.lead}>
            Three steps from a GitHub sign-in to notifications about every
            workflow run you follow.
          </p>
          <ol className={S.steps}>
            {STEPS.map(({ title, body }) => (
              <li className={S.step} key={title}>
                <h3 className={S.stepTitle}>{title}</h3>
                <p className={S.stepBody}>{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className={S.section} aria-labelledby="faq-heading">
          <h2 id="faq-heading" className={S.sectionTitle}>
            Frequently asked questions
          </h2>
          <div className={S.faq}>
            {FAQ.map(({ question, answer }) => (
              <article className={S.faqItem} key={question}>
                <h3 className={S.faqQuestion}>{question}</h3>
                <p className={S.faqAnswer}>{answer}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
