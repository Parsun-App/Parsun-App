import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from '@core/i18n/language.service';
import { TranslationService } from '@core/i18n/translation.service';

@Pipe({ name: 'translateOptions', standalone: true, pure: false })
export class TranslateOptionsPipe implements PipeTransform {
  private readonly translations = inject(TranslationService);
  private readonly language = inject(LanguageService);

  private lastOptions: readonly { label?: string }[] | null | undefined;
  private lastPlaceholdersOnly: boolean | undefined;
  private lastLanguage: string | undefined;
  private lastResult: { label?: string }[] = [];

  transform<T extends { label?: string }>(
    options: readonly T[] | null | undefined,
    placeholdersOnly = false,
  ): T[] {
    const language = this.language.language();
    if (
      options === this.lastOptions &&
      placeholdersOnly === this.lastPlaceholdersOnly &&
      language === this.lastLanguage
    ) {
      return this.lastResult as T[];
    }

    const result = (options ?? []).map((option) => ({
      ...option,
      ...(typeof option.label === 'string' &&
      (!placeholdersOnly || !('value' in option) || option.value == null || option.value === '')
        ? { label: this.translations.t(option.label) }
        : {}),
    }));

    this.lastOptions = options;
    this.lastPlaceholdersOnly = placeholdersOnly;
    this.lastLanguage = language;
    this.lastResult = result;
    return result as T[];
  }
}
