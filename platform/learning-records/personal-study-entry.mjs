// The generated standalone package imports this entry. Review fixtures keep
// using their original guarded defaults; the published source app is untouched.
import {personalStudyRuntime} from "./personal-device-runtime.mjs";
import {attachReleasedPersonalStudy as attachReleased} from "./released-personal-study.mjs";
import {attachCurriculumPersonalReview as attachCurriculum} from "./curriculum-personal-review.mjs";

export const attachReleasedPersonalStudy=options=>attachReleased({...options,runtime:personalStudyRuntime});
export const attachCurriculumPersonalReview=options=>attachCurriculum({...options,runtime:personalStudyRuntime});
