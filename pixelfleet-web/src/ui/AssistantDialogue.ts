export interface DialogueEntry {
  speaker: string;
  portrait: 'sailor' | 'officer' | 'pilot';
  text: string;
}

export interface DialogueOptions {
  speaker: string;
  portrait: 'sailor' | 'officer' | 'pilot';
  lines: string[];
  entries?: DialogueEntry[];
  className?: string;
  onComplete?: () => void;
}

export class AssistantDialogue {
  private readonly el: HTMLDivElement;
  private readonly textEl: HTMLDivElement | null;
  private readonly feedbackEl: HTMLDivElement;
  private readonly nextBtn: HTMLButtonElement;
  private readonly lines: string[];
  private readonly onComplete?: () => void;
  private readonly stacked: boolean;
  private index = 0;

  constructor(root: HTMLElement, options: DialogueOptions) {
    this.lines = options.lines;
    this.onComplete = options.onComplete;
    this.stacked = Boolean(options.entries && options.entries.length > 0);

    this.el = document.createElement('div');
    const extra = options.className ? ` ${options.className}` : '';
    this.el.className = this.stacked ? `dialogue-box dialogue-stack${extra}` : `dialogue-box${extra}`;

    if (this.stacked && options.entries) {
      const rows = options.entries
        .slice(0, 3)
        .map(
          (entry) => `
        <div class="dialogue-row">
          <img class="dialogue-portrait compact" src="/assets/textures/portraits/portrait_${entry.portrait}.png" alt="${entry.speaker}" />
          <div class="dialogue-body">
            <div class="dialogue-speaker">${entry.speaker}</div>
            <div class="dialogue-text">${entry.text}</div>
          </div>
        </div>`,
        )
        .join('');

      this.el.innerHTML = `
        <div class="dialogue-rows">${rows}</div>
        <div class="dialogue-stack-footer">
          <div class="dialogue-feedback hidden"></div>
          <div class="dialogue-actions row">
            <button type="button" class="nav-btn primary" id="dlg-next">Listo</button>
          </div>
        </div>
      `;
      this.textEl = null;
    } else {
      this.el.innerHTML = `
        <img class="dialogue-portrait" src="/assets/textures/portraits/portrait_${options.portrait}.png" alt="${options.speaker}" />
        <div class="dialogue-body">
          <div class="dialogue-speaker">${options.speaker}</div>
          <div class="dialogue-text"></div>
          <div class="dialogue-feedback hidden"></div>
        </div>
        <div class="dialogue-actions">
          <button type="button" class="nav-btn primary" id="dlg-next">Siguiente</button>
          <button type="button" class="nav-btn" id="dlg-skip">Saltar</button>
        </div>
      `;
      this.textEl = this.el.querySelector('.dialogue-text') as HTMLDivElement;
    }

    this.feedbackEl = this.el.querySelector('.dialogue-feedback') as HTMLDivElement;
    this.nextBtn = this.el.querySelector('#dlg-next') as HTMLButtonElement;
    this.nextBtn.addEventListener('click', () => (this.stacked ? this.finish() : this.advance()));
    this.el.querySelector('#dlg-skip')?.addEventListener('click', () => this.finish());

    root.appendChild(this.el);
    if (!this.stacked) this.renderLine();
  }

  setFeedback(text: string): void {
    const clean = text.trim();
    this.feedbackEl.textContent = clean;
    this.feedbackEl.classList.toggle('hidden', clean.length === 0);
  }

  setScreenPosition(x: number, y: number): void {
    this.el.style.left = `${x}px`;
    this.el.style.top = `${y}px`;
    this.el.style.bottom = 'auto';
    this.el.style.transform = 'translate(-50%, -100%)';
  }

  private renderLine(): void {
    if (!this.textEl) return;
    this.textEl.textContent = this.lines[this.index] ?? '';
    this.nextBtn.textContent = this.index >= this.lines.length - 1 ? 'Listo' : 'Siguiente';
  }

  private advance(): void {
    this.index += 1;
    if (this.index >= this.lines.length) {
      this.finish();
    } else {
      this.renderLine();
    }
  }

  private finish(): void {
    this.dispose();
    this.onComplete?.();
  }

  dispose(): void {
    this.el.remove();
  }
}
