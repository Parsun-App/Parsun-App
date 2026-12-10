import { DatePipe, DecimalPipe } from '@angular/common';
import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from '@core/i18n/language.service';

/**
 * `DatePipe` and `DecimalPipe` are relatively expensive to build because they
 * resolve locale data on construction. Pipes are instantiated per binding, so
 * creating a new formatter inside `transform` allocated a formatter on every
 * change detection cycle. One formatter per locale is shared instead.
 */
const datePipes = new Map<string, DatePipe>();
const decimalPipes = new Map<string, DecimalPipe>();

function datePipe(locale: string): DatePipe {
  let pipe = datePipes.get(locale);
  if (!pipe) {
    pipe = new DatePipe(locale);
    datePipes.set(locale, pipe);
  }
  return pipe;
}

function decimalPipe(locale: string): DecimalPipe {
  let pipe = decimalPipes.get(locale);
  if (!pipe) {
    pipe = new DecimalPipe(locale);
    decimalPipes.set(locale, pipe);
  }
  return pipe;
}

@Pipe({ name: 'localizedDate', standalone: true, pure: false })
export class LocalizedDatePipe implements PipeTransform {
  private readonly language = inject(LanguageService);
  private lastKey: string | null = null;
  private lastValue: string | null = null;

  transform(
    value: string | number | Date | null | undefined,
    format = 'mediumDate',
    timezone?: string,
    _locale?: string,
  ): string | null {
    const locale = this.language.language();
    const key = locale + '\u0000' + format + '\u0000' + (timezone ?? '') + '\u0000' + value;
    if (key === this.lastKey) return this.lastValue;

    const preferredFormat =
      locale === 'en' ? format.replaceAll('dd/MM/yyyy', 'MM/dd/yyyy') : format;
    const result = datePipe(this.language.locale()).transform(value, preferredFormat, timezone);
    this.lastKey = key;
    this.lastValue = result;
    return result;
  }
}

@Pipe({ name: 'localizedNumber', standalone: true, pure: false })
export class LocalizedNumberPipe implements PipeTransform {
  private readonly language = inject(LanguageService);
  private lastKey: string | null = null;
  private lastValue: string | null = null;

  transform(
    value: number | string | null | undefined,
    digitsInfo?: string,
    _locale?: string,
  ): string | null {
    const locale = this.language.language();
    const key = locale + '\u0000' + (digitsInfo ?? '') + '\u0000' + value;
    if (key === this.lastKey) return this.lastValue;

    const result = decimalPipe(this.language.locale()).transform(value, digitsInfo);
    this.lastKey = key;
    this.lastValue = result;
    return result;
  }
}

@Pipe({ name: 'localizedCurrency', standalone: true, pure: false })
export class LocalizedCurrencyPipe implements PipeTransform {
  private readonly language = inject(LanguageService);
  private lastKey: string | null = null;
  private lastValue: string | null = null;

  transform(
    value: number | string | null | undefined,
    _currencyCode = 'USD',
    _display: string | boolean = 'symbol',
    digitsInfo?: string,
    _locale?: string,
  ): string | null {
    if (value === null || value === undefined || value === '') return null;

    const locale = this.language.language();
    const key =
      locale +
      '\u0000' +
      (_currencyCode ?? '') +
      '\u0000' +
      (_display ?? '') +
      '\u0000' +
      (digitsInfo ?? '') +
      '\u0000' +
      value;
    if (key === this.lastKey) return this.lastValue;

    const formatted = decimalPipe(this.language.locale()).transform(value, digitsInfo ?? '1.2-2');
    const result = formatted === null ? null : `${formatted}$`;
    this.lastKey = key;
    this.lastValue = result;
    return result;
  }
}
