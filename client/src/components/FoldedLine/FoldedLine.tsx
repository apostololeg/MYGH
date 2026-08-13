import {
  MouseEvent,
  ReactNode,
  UIEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Button, Icon, Scroll } from "@homecode/ui";

import S from "./FoldedLine.styl";
import { FoldedLineActionsProvider } from "./FoldedLineActionsContext";

function cn(...parts: Array<string | false | undefined | null>) {
  return parts.filter(Boolean).join(" ");
}

type Props = {
  trigger: ReactNode | ((isFolded: boolean) => ReactNode);
  children?: ReactNode;
  defaultFolded?: boolean;
  className?: string;
  folded?: boolean;
  hideFoldButton?: boolean;
  onFoldedChange?: (folded: boolean) => void;
  onScrollInnerRef?: (el: HTMLDivElement | null) => void;
  onScrollInner?: (e: UIEvent<HTMLDivElement>) => void;
  /** When false, render children inline without a scroll container. */
  contentScrolling?: boolean;
};

export default function FoldedLine({
  trigger,
  children,
  defaultFolded = true,
  className,
  folded: foldedProp,
  onFoldedChange,
  onScrollInnerRef,
  hideFoldButton = false,
  onScrollInner,
  contentScrolling = true,
}: Props) {
  const [uncontrolledFolded, setUncontrolledFolded] = useState(defaultFolded);
  const isControlled = foldedProp !== undefined;
  const isFolded = isControlled ? foldedProp : uncontrolledFolded;
  const setFolded = (next: boolean) => {
    if (isControlled) onFoldedChange?.(next);
    else setUncontrolledFolded(next);
  };
  const [actions, setActions] = useState<Map<string, ReactNode>>(new Map());
  const triggerRef = useRef<HTMLDivElement>(null);

  const registerAction = useCallback((id: string, node: ReactNode | null) => {
    setActions((prev) => {
      const next = new Map(prev);
      if (node == null) next.delete(id);
      else next.set(id, node);
      return next;
    });
  }, []);

  useEffect(() => {
    if (isFolded) setActions(new Map());
  }, [isFolded]);

  const isInteractiveTarget = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return false;
    return Boolean(
      target.closest(
        'a[href], button, [role="button"], input, textarea, select, label',
      ),
    );
  };

  const handleClick = (e: MouseEvent) => {
    if (!children || isInteractiveTarget(e.target)) return;

    if (isFolded) {
      setFolded(false);
      return;
    }

    if (triggerRef.current?.contains(e.target as Node)) {
      setFolded(true);
    }
  };

  return (
    <div
      className={cn(
        S.root,
        isFolded && S.folded,
        Boolean(children) && S.hasChildren,
        className,
      )}
      onClick={handleClick}
    >
      <div
        ref={triggerRef}
        className={cn(Boolean(children) && S.triggerInteractive)}
      >
        {typeof trigger === "function" ? trigger(isFolded) : trigger}
      </div>
      {!isFolded && children && (
        <div className={S.content}>
          <FoldedLineActionsProvider registerAction={registerAction}>
            {contentScrolling ? (
              <Scroll
                y
                size="s"
                autoHide
                className={S.scroll}
                innerClassName={S.scrollInner}
                offset={{ y: { before: 4, after: 14 } }}
                onInnerRef={onScrollInnerRef}
                onScroll={onScrollInner}
              >
                {children}
              </Scroll>
            ) : (
              <div className={S.scrollInner}>{children}</div>
            )}
            <div className={S.actions}>
              {Array.from(actions.values())}
              {!hideFoldButton && (
                <Button
                  size="s"
                  round
                  onClick={(e) => {
                    e.stopPropagation();
                    setFolded(true);
                  }}
                >
                  <Icon type="chevronUp" size="s" />
                  Fold
                </Button>
              )}
            </div>
          </FoldedLineActionsProvider>
        </div>
      )}
    </div>
  );
}
