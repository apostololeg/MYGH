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
    body: "See the latest GitHub Actions runs from your subscribed workflows in one feed — grouped by day, with status, duration, and a link back to GitHub.",
  },
  {
    title: "Subscribe to the workflows you care about",
    body: "Pick a repository and subscribe to one workflow or all of them. The first subscribe on a repo creates a GitHub webhook automatically — no manual webhook or secret setup.",
  },
  {
    title: "In-tab alerts and browser push",
    body: "While Dashboard is open, updates arrive over WebSocket. When the tab is closed, browser push covers workflow started and finished — enable it in Settings → Notifications.",
  },
];

const STEPS = [
  {
    title: "Sign in with GitHub",
    body: "One OAuth sign-in connects MYGH to the repositories you already have access to — nothing to install, no config files to maintain.",
  },
  {
    title: "Subscribe to workflows",
    body: "Pick a repo and subscribe to one workflow or all of them. The first subscribe on that repo creates a GitHub webhook; the last unsubscribe removes it.",
  },
  {
    title: "Get notified on every run",
    body: "In-tab alerts while Dashboard is open. For background alerts, enable browser push in Settings → Notifications. Push covers workflow started and finished (completed or failed).",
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
      "Yes. MYGH lists the organizations you belong to, so you can switch between your personal account and any organization, and subscribe to their workflows just like your own.",
  },
  {
    question: "Do I need to add a GitHub webhook myself?",
    answer:
      "No. The first workflow subscribe on a repository creates the webhook automatically. Unsubscribing from the last remaining workflow on that repo removes it. You do not add webhooks or secrets in GitHub repository settings.",
  },
  {
    question: "How do notifications work when the app is closed?",
    answer:
      "Enable browser push in Settings → Notifications — the browser will ask for permission. If Dashboard is open, you get an in-tab WebSocket alert. If the tab is closed, workflow started and finished events are sent as a Web Push notification. The MYGH server must be reachable (production: gh.apostol.space).",
  },
  {
    question: "Which workflow events does MYGH notify me about?",
    answer:
      "Workflow started and finished (completed or failed) for subscribed workflows. Notifications include the repository, workflow name, and a link to the run on GitHub.",
  },
  {
    question: "Can I track only some workflows in a repository?",
    answer:
      "Yes. Subscribe to one workflow or all of them in a repository. The feed and notifications stay limited to what you subscribed to.",
  },
  {
    question: "Is there a mobile app, email, or Slack?",
    answer:
      "No. MYGH is a web app. Background alerts use browser push (Web Push + VAPID) only — there is no mobile app, email, Slack, or FCM.",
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
          Sign in, subscribe to workflows, and get notified when CI starts or
          finishes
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
            with GitHub, pick repositories, and subscribe to one workflow or all
            of them. The first subscribe on a repo creates a GitHub webhook
            automatically. Get in-tab alerts while Dashboard is open, or enable
            browser push in Settings → Notifications when the tab is closed.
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
            Three steps from a GitHub sign-in to in-tab and browser push
            notifications for the workflows you follow.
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
