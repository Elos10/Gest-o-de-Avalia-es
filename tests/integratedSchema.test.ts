import {describe,it,expect} from 'vitest';
import {Prisma} from '@prisma/client';

describe('generated Prisma client matches the integrated database',()=>{
 const tables:Record<string,string>={Organization:'organizations',Profile:'profiles',EducationalUnit:'educational_units',UnitMembership:'unit_memberships',SchoolClass:'school_classes',Student:'students',Assessment:'assessments',OfficialAnswer:'official_answers',AnswerSheet:'answer_sheets',ReadingProcessing:'reading_processings',StudentAnswer:'student_answers',Result:'results'};
 for(const [model,table] of Object.entries(tables))it(`maps ${model} to its existing integrated table`,()=>{
  expect(Prisma.dmmf.datamodel.models.find(item=>item.name===model)?.dbName).toBe(`avalia_${table}`);
 });
 for(const name of ['UserRole','Subject','TimeMode','AssessmentStatus','ProcessingStatus','AnswerStatus'])it(`maps ${name} to the integrated enum`,()=>{
  expect(Prisma.dmmf.datamodel.enums.find(item=>item.name===name)?.dbName).toBe(`Avalia${name}`);
 });
});
