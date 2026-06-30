import { Component, EventEmitter, Input, Output } from '@angular/core';

/** 1–5 star rating. Read-only by default; set [editable]="true" and bind (valueChange) to pick. */
@Component({
  selector: 'app-stars',
  template: `
    <span class="stars" [class.edit]="editable" [class.sm]="size === 'sm'" [attr.aria-label]="(value ?? 0) + ' out of 5 stars'"
          (mouseleave)="hover = 0">
      <button type="button" *ngFor="let n of [1, 2, 3, 4, 5]" [disabled]="!editable"
              [class.on]="n <= (hover || rounded)" (mouseenter)="editable && (hover = n)" (click)="pick(n)"
              [attr.aria-label]="n + ' star' + (n > 1 ? 's' : '')">★</button>
    </span>`,
  styles: [`
    .stars { display: inline-flex; gap: 1px; vertical-align: middle; }
    button { border: 0; background: none; padding: 0; font-size: 1.05rem; line-height: 1; color: #d6d0c4; cursor: default; }
    button.on { color: #e0a100; }
    .edit button { cursor: pointer; font-size: 1.6rem; transition: transform 0.1s; }
    .edit button:hover { transform: scale(1.15); }
    .sm button { font-size: 0.85rem; }
    button:disabled { opacity: 1; }
  `],
})
export class StarsComponent {
  @Input() value: number | null = 0;
  @Input() editable = false;
  @Input() size: 'sm' | 'md' = 'md';
  @Output() valueChange = new EventEmitter<number>();
  hover = 0;
  get rounded(): number { return Math.round(this.value ?? 0); }
  pick(n: number): void { if (this.editable) this.valueChange.emit(n); }
}
