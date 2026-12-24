import {
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';
import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { editedRecordId } from '../context/request-context';

@ValidatorConstraint({ name: 'Unique', async: true })
@Injectable()
export class UniqueConstraint implements ValidatorConstraintInterface {
  constructor(private readonly entityManager: EntityManager) {}

  async validate(value: any, args: ValidationArguments) {
    const [entityClass, property] = args.constraints;

    const found = await this.entityManager.findOne(entityClass, {
      where: { [property]: value },
    });

    // Na edição, o valor atual do próprio registro não é conflito
    // (salvar sem mudar o nome não pode dar "já está em uso").
    return !found || found.id === editedRecordId();
  }

  defaultMessage(args: ValidationArguments) {
    return `${args.value} já está em uso.`;
  }
}
