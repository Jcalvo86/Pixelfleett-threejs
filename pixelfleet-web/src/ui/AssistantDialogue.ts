export interface DialogueOptions {
  speaker: string;
  portrait: 'sailor' | 'officer' | 'pilot';
  lines: string[];
  onComplete?: () => void;
}

export class AssistantDialogue {
  private readonly el: HTMLDivElement;
  private readonly textEl: HTMLDivElement;
  private readonly nextBtn: HTMLButtonElement;
  private readonly lines: string[];
  private readonly onComplete?: () => void;
  private index = 0;

  constructor(root: HTMLElement, options: DialogueOptions) {
    this.lines = options.lines;
    this.onComplete = options.onComplete;

    this.el = document.createElement('div');
    this.el.className = 'dialogue-box';
    this.el.innerHTML = `
      <img class="dialogue-portrait" src="/assets/textures/portraits/portrait_${options.portrait}.png" alt="${options.speaker}" />
      <div class="dialogue-body">
        <div class="dialogue-speaker">${options.speaker}</div>
        <div class="dialogue-text"></div>
      </div>
      <div class="dialogue-actions">
        <button type="button" class="nav-btn primary" id="dlg-next">Siguiente</button>
        <button type="button" class="nav-btn" id="dlg-skip">Saltar</button>
      </div>
    `;

    this.textEl = this.el.querySelector('.dialogue-text') as HTMLDivElement;
    this.nextBtn = this.el.querySelector('#dlg-next') as HTMLButtonElement;
    this.nextBtn.addEventListener('click', () => this.advance());
    this.el.querySelector('#dlg-skip')?.addEventListener('click', () => this.finish());

    root.appendChild(this.el);
    this.renderLine();
  }

  private renderLine(): void {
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
