import { Pipe, PipeTransform, inject } from '@angular/core';
import { TranslationParameters, TranslationService } from '@core/i18n/translation.service';

@Pipe({ name: 'translate', standalone: true, pure: false })
export class TranslatePipe implements PipeTransform {
  private readonly translations = inject(TranslationService);
  private lastValue: string | null | undefined;
  private lastParameters: TranslationParameters | undefined;
  private lastLanguage: string | undefined;
  private lastResult = '';

  transform(value: string | null | undefined, parameters?: TranslationParameters): string {
    const language = this.translations.language.language();
    if (
      value === this.lastValue &&
      parameters === this.lastParameters &&
      language === this.lastLanguage
    ) {
      return this.lastResult;
    }

    this.lastValue = value;
    this.lastParameters = parameters;
    this.lastLanguage = language;
    this.lastResult = this.translations.t(value, parameters);
    return this.lastResult;
  }
}
