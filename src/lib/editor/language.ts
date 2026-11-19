export {
	loadLanguageForPath as languageFor,
	loadLanguageExtension
} from '$lib/languages/loaders';
export {
	detectLanguage,
	getLanguageById,
	listLanguages,
	type LanguageId,
	type LanguageSpec,
	type LanguageCategory
} from '$lib/languages/registry';
