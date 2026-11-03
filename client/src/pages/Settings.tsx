import AppHeader from "../components/AppHeader";
import { Button, H2, Slider, Toggle } from "@homecode/ui";
import OrgPicker from "../components/OrgPicker/OrgPicker";
import { Play, RotateCcw, Upload } from "lucide-react";
import PushNotifications from "../components/PushNotifications/PushNotifications";
import S from "./Settings.styl";
import cn from "classnames";
import { useRef, useState } from "react";
import { type BuildSoundKind, previewBuildSound } from "../services/buildSounds";
import {
  resetCustomSound,
  setCustomSound,
  useCustomSounds,
} from "../services/customSounds";
import shared from "../styles/shared.styl";
import { useSoundSettings } from "../stores/soundSettings";

function SoundRow({
  label,
  checked,
  onToggle,
  outcome,
  customName,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
  outcome: BuildSoundKind;
  customName?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      await setCustomSound(outcome, file);
      previewBuildSound(outcome);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save that sound.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const onReset = async () => {
    setError(null);
    try {
      await resetCustomSound(outcome);
    } catch {
      setError("Couldn't reset the sound.");
    }
  };

  return (
    <div className={S.soundItem}>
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
        <Button
          type="button"
          size="s"
          round
          square
          title="Choose a custom sound"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          <Upload size={14} />
        </Button>
        {customName && (
          <Button
            type="button"
            size="s"
            round
            square
            title="Reset to default sound"
            onClick={onReset}
          >
            <RotateCcw size={14} />
          </Button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="audio/*"
          hidden
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
      </div>
      <div className={cn(S.soundSource, error && S.soundError)}>
        {error ?? (customName ? `Custom: ${customName}` : "Default sound")}
      </div>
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
  const customSounds = useCustomSounds();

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
            customName={customSounds.start}
          />
          <SoundRow
            label="Play successful build sound"
            checked={playSuccessSound}
            onToggle={() => setPlaySuccessSound(!playSuccessSound)}
            outcome="success"
            customName={customSounds.success}
          />
          <SoundRow
            label="Play failed build sound"
            checked={playFailureSound}
            onToggle={() => setPlayFailureSound(!playFailureSound)}
            outcome="failure"
            customName={customSounds.failure}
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
