
import { Controller, Get } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppService } from './app.service.js';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly dataSource: DataSource,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('db-check')
  async checkDatabase() {
    const result = await this.dataSource.query(
      'SELECT DATABASE() AS databaseName',
    );

    return {
      message: 'Database connection successful',
      database: result[0].databaseName,
    };
  }
}

