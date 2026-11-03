import AppHeader from "../components/AppHeader";
import { Button, H2, Slider, Toggle } from "@homecode/ui";
import OrgPicker from "../components/OrgPicker/OrgPicker";
import { Play } from "lucide-react";
import PushNotifications from "../components/PushNotifications/PushNotifications";
import S from "./Settings.styl";
import cn from "classnames";
import { type BuildSoundKind, previewBuildSound } from "../services/buildSounds";
import shared from "../styles/shared.styl";
import { useSoundSettings } from "../stores/soundSettings";

function SoundRow({
  label,
  checked,
  onToggle,
  outcome,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
  outcome: BuildSoundKind;
}) {
  return (
    <div className={S.soundRow}>
      <Toggle size="s" label={label} checked={checked} onChange={onToggle} />
      <Button
        type="button"
        size="s"
        round
        square
        title={`Preview ${label.toLowerCase()}`}
        onClick={() => previewBuildSound(outcome)}
      >
        <Play size={14} />
      </Button>
    </div>
  );
}

export default function Settings() {
  const {
    playStartSound,
    playSuccessSound,
    playFailureSound,
    volume,
    setPlayStartSound,
    setPlaySuccessSound,
    setPlayFailureSound,
    setVolume,
  } = useSoundSettings();

  return (
    <div className={shared.dashboard}>
      <AppHeader />
      <main className={cn(shared.page, S.root)}>
        <H2 anchor={false}>Organizations</H2>
        <OrgPicker />
        <H2 anchor={false}>Notifications</H2>
        <PushNotifications />
        <H2 anchor={false}>Sounds</H2>
        <div className={S.soundToggles}>
          <SoundRow
            label="Play build started sound"
            checked={playStartSound}
            onToggle={() => setPlayStartSound(!playStartSound)}
            outcome="start"
          />
          <SoundRow
            label="Play successful build sound"
            checked={playSuccessSound}
            onToggle={() => setPlaySuccessSound(!playSuccessSound)}
            outcome="success"
          />
          <SoundRow
            label="Play failed build sound"
            checked={playFailureSound}
            onToggle={() => setPlayFailureSound(!playFailureSound)}
            outcome="failure"
          />
          <Slider
            className={S.volumeSlider}
            label="Volume"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            size="s"
            aria-label="Volume level"
            onChange={setVolume}
          />
        </div>
        <footer className={S.footer}>v{process.env.APP_VERSION}</footer>
      </main>
    </div>
  );
}
