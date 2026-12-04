import { Component, computed, forwardRef, input, output, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';

@Component({
  selector: 'app-quantity-input',
  imports: [InputTextModule],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => QuantityInput),
      multi: true,
    },
  ],
  templateUrl: './quantity-input.html',
  styleUrl: './quantity-input.css',
})
export class QuantityInput implements ControlValueAccessor {
  readonly inputId = input('');
  readonly maxFractionDigits = input(0);
  readonly min = input(0);
  readonly step = input(1);
  readonly showButtons = input(true);
  readonly placeholder = input('0');
  readonly text = signal('');
  readonly disabled = signal(false);
  readonly numericValue = computed(() => this.parseValue(this.text()));
  readonly invalid = computed(() => this.text().trim() !== '' && this.numericValue() === null);
  readonly selectOnFocus = input(true);
  readonly quantityConfirmed = output<void>();

  private onChange: (value: number | null) => void = () => {};

  private onTouched: () => void = () => {};

  writeValue(value: number | null): void {
    this.text.set(value === null || value === undefined ? '' : String(value));
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }

  handleInput(event: Event): void {
    const element = event.target as HTMLInputElement;

    const value = element.value;

    this.text.set(value);

    this.onChange(this.parseValue(value));
  }

  handleBlur(): void {
    const value = this.numericValue();

    if (value !== null) {
      this.text.set(String(value));
    }

    this.onTouched();
  }

  increment(): void {
    this.changeByStep(this.step());
  }

  decrement(): void {
    this.changeByStep(-this.step());
  }

  handleEnter(event: Event): void {
    if (!(event instanceof KeyboardEvent)) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (event.repeat || event.isComposing || this.disabled()) {
      return;
    }

    if (this.numericValue() === null) {
      return;
    }

    this.quantityConfirmed.emit();
  }

  //########## Métodos Privados ##########

  private changeByStep(amount: number): void {
    if (this.disabled() || this.invalid()) {
      return;
    }

    const current = this.numericValue() ?? this.min();

    const factor = 10 ** this.maxFractionDigits();

    const value = Math.max(
      this.min(),

      Math.round((current + amount) * factor) / factor,
    );

    if (this.parseValue(String(value)) === null) {
      return;
    }

    this.text.set(String(value));

    this.onChange(value);

    this.onTouched();
  }

  private parseValue(raw: string): number | null {
    const value = raw.trim();

    if (!value) {
      return null;
    }

    const decimals = this.maxFractionDigits();

    const pattern =
      decimals === 0
        ? /^\d+$/
        : new RegExp(`^(?:\\d+(?:[.,]\\d{0,${decimals}})?|` + `[.,]\\d{1,${decimals}})$`);

    if (!pattern.test(value)) {
      return null;
    }

    const numeric = Number(value.replace(',', '.'));

    const scaled = numeric * 10 ** decimals;

    if (
      !Number.isFinite(numeric) ||
      numeric < this.min() ||
      !Number.isSafeInteger(Math.round(scaled))
    ) {
      return null;
    }

    return numeric;
  }

  handleFocus(event: FocusEvent): void {
    if (!this.selectOnFocus()) {
      return;
    }

    const element = event.target as HTMLInputElement;
    element.select();
  }
}
