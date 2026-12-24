import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1798110460703 implements MigrationInterface {
  name = 'InitialSchema1798110460703';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE \`feature\` (\`id\` int NOT NULL AUTO_INCREMENT, \`name\` varchar(300) NOT NULL, \`description\` varchar(600) NULL, \`baseurl\` varchar(100) NOT NULL, \`route\` varchar(100) NOT NULL, \`method\` enum ('GET', 'POST', 'PATCH', 'DELETE') NOT NULL, \`is_active\` tinyint NOT NULL DEFAULT 1, \`created_at\` datetime NULL, \`updated_at\` datetime NULL, UNIQUE INDEX \`IDX_4832be692a2dc63d67e8e93c75\` (\`name\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`profile\` (\`id\` int NOT NULL AUTO_INCREMENT, \`name\` varchar(300) NOT NULL, \`is_active\` tinyint NOT NULL DEFAULT 1, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`user\` (\`id\` int NOT NULL AUTO_INCREMENT, \`name\` varchar(300) NOT NULL, \`birthdate\` date NOT NULL, \`phone\` varchar(50) NOT NULL, \`tax_id\` varchar(50) NOT NULL, \`email\` varchar(150) NOT NULL, \`password\` varchar(300) NOT NULL, \`photo\` varchar(300) NULL, \`security_code\` varchar(6) NULL, \`security_code_sent_at\` datetime NULL, \`security_code_attempts\` int NOT NULL DEFAULT '0', \`failed_login_attempts\` int NOT NULL DEFAULT '0', \`locked_until\` datetime NULL, \`token_version\` int NOT NULL DEFAULT '0', \`is_active\` tinyint NOT NULL DEFAULT 1, \`is_verified\` tinyint NOT NULL DEFAULT 0, \`is_deleted\` tinyint NOT NULL DEFAULT 0, \`created_at\` datetime NULL, \`updated_at\` datetime NULL, \`deleted_at\` datetime NULL, \`address_id\` int NULL, \`profile_id\` int NULL, UNIQUE INDEX \`IDX_e12875dfb3b1d92d7d7c5377e2\` (\`email\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`state\` (\`id\` int NOT NULL AUTO_INCREMENT, \`name\` varchar(300) NOT NULL, \`short_name\` varchar(10) NULL, \`country_id\` int NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`sector\` (\`id\` int NOT NULL AUTO_INCREMENT, \`name\` varchar(150) NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`address\` (\`id\` int NOT NULL AUTO_INCREMENT, \`street\` varchar(300) NOT NULL, \`complement\` varchar(300) NULL, \`number\` int NULL, \`zipcode\` varchar(50) NOT NULL, \`country_id\` int NOT NULL, \`state_id\` int NOT NULL, \`city_id\` int NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`orders\` (\`id\` int NOT NULL AUTO_INCREMENT, \`user_id\` int NOT NULL, \`status\` enum ('pending', 'paid', 'shipped', 'delivered', 'canceled') NOT NULL DEFAULT 'pending', \`total\` decimal(12,2) NOT NULL, \`address_id\` int NOT NULL, \`created_at\` datetime NOT NULL, \`updated_at\` datetime NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`order_item\` (\`id\` int NOT NULL AUTO_INCREMENT, \`order_id\` int NOT NULL, \`product_id\` int NOT NULL, \`product_name\` varchar(150) NOT NULL, \`quantity\` int NOT NULL, \`unit_price\` decimal(10,2) NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`product\` (\`id\` int NOT NULL AUTO_INCREMENT, \`name\` varchar(150) NOT NULL, \`description\` varchar(300) NULL, \`brand\` varchar(150) NULL, \`price\` decimal(10,2) NOT NULL DEFAULT '0.00', \`image_url\` varchar(500) NULL, \`is_active\` tinyint NOT NULL DEFAULT 1, \`is_deleted\` tinyint NULL DEFAULT 0, \`created_at\` datetime NOT NULL, \`updated_at\` datetime NULL, \`deleted_at\` datetime NULL, \`category_id\` int NOT NULL, \`company_id\` int NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`favorite\` (\`id\` int NOT NULL AUTO_INCREMENT, \`user_id\` int NOT NULL, \`product_id\` int NOT NULL, \`created_at\` datetime NOT NULL, UNIQUE INDEX \`UQ_favorite_user_product\` (\`user_id\`, \`product_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`city\` (\`id\` int NOT NULL AUTO_INCREMENT, \`name\` varchar(300) NOT NULL, \`state_id\` int NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`country\` (\`id\` int NOT NULL AUTO_INCREMENT, \`name\` varchar(300) NOT NULL, \`isocode\` varchar(4) NULL, \`phonecode\` varchar(50) NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`cart_item\` (\`id\` int NOT NULL AUTO_INCREMENT, \`user_id\` int NOT NULL, \`product_id\` int NOT NULL, \`quantity\` int NOT NULL, \`unit_price\` decimal(10,2) NOT NULL, \`created_at\` datetime NOT NULL, \`updated_at\` datetime NULL, UNIQUE INDEX \`UQ_cart_item_user_product\` (\`user_id\`, \`product_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`category\` (\`id\` int NOT NULL AUTO_INCREMENT, \`name\` varchar(150) NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`company\` (\`id\` int NOT NULL AUTO_INCREMENT, \`name\` varchar(150) NOT NULL, \`description\` varchar(300) NULL, \`linkedin_link\` varchar(300) NULL, \`homepage_link\` varchar(300) NULL, \`tax_id\` varchar(50) NOT NULL, \`is_active\` tinyint NOT NULL DEFAULT 1, \`is_deleted\` tinyint NULL DEFAULT 0, \`created_at\` datetime NOT NULL, \`updated_at\` datetime NULL, \`deleted_at\` datetime NULL, \`sector_id\` int NOT NULL, \`address_id\` int NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`profile_features_feature\` (\`profileId\` int NOT NULL, \`featureId\` int NOT NULL, INDEX \`IDX_61e95f026e27a6811b47975cc8\` (\`profileId\`), INDEX \`IDX_84323f3143558f127b4ea1ed39\` (\`featureId\`), PRIMARY KEY (\`profileId\`, \`featureId\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `ALTER TABLE \`user\` ADD CONSTRAINT \`FK_f44d0cd18cfd80b0fed7806c3b7\` FOREIGN KEY (\`profile_id\`) REFERENCES \`profile\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`orders\` ADD CONSTRAINT \`FK_d39c53244703b8534307adcd073\` FOREIGN KEY (\`address_id\`) REFERENCES \`address\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`order_item\` ADD CONSTRAINT \`FK_e9674a6053adbaa1057848cddfa\` FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`favorite\` ADD CONSTRAINT \`FK_b3e2e24d544d819cae3679b4084\` FOREIGN KEY (\`product_id\`) REFERENCES \`product\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`cart_item\` ADD CONSTRAINT \`FK_67a2e8406e01ffa24ff9026944e\` FOREIGN KEY (\`product_id\`) REFERENCES \`product\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`profile_features_feature\` ADD CONSTRAINT \`FK_61e95f026e27a6811b47975cc80\` FOREIGN KEY (\`profileId\`) REFERENCES \`profile\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE \`profile_features_feature\` ADD CONSTRAINT \`FK_84323f3143558f127b4ea1ed394\` FOREIGN KEY (\`featureId\`) REFERENCES \`feature\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`profile_features_feature\` DROP FOREIGN KEY \`FK_84323f3143558f127b4ea1ed394\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`profile_features_feature\` DROP FOREIGN KEY \`FK_61e95f026e27a6811b47975cc80\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`cart_item\` DROP FOREIGN KEY \`FK_67a2e8406e01ffa24ff9026944e\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`favorite\` DROP FOREIGN KEY \`FK_b3e2e24d544d819cae3679b4084\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`order_item\` DROP FOREIGN KEY \`FK_e9674a6053adbaa1057848cddfa\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`orders\` DROP FOREIGN KEY \`FK_d39c53244703b8534307adcd073\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`user\` DROP FOREIGN KEY \`FK_f44d0cd18cfd80b0fed7806c3b7\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_84323f3143558f127b4ea1ed39\` ON \`profile_features_feature\``,
    );
    await queryRunner.query(
      `DROP INDEX \`IDX_61e95f026e27a6811b47975cc8\` ON \`profile_features_feature\``,
    );
    await queryRunner.query(`DROP TABLE \`profile_features_feature\``);
    await queryRunner.query(`DROP TABLE \`company\``);
    await queryRunner.query(`DROP TABLE \`category\``);
    await queryRunner.query(
      `DROP INDEX \`UQ_cart_item_user_product\` ON \`cart_item\``,
    );
    await queryRunner.query(`DROP TABLE \`cart_item\``);
    await queryRunner.query(`DROP TABLE \`country\``);
    await queryRunner.query(`DROP TABLE \`city\``);
    await queryRunner.query(
      `DROP INDEX \`UQ_favorite_user_product\` ON \`favorite\``,
    );
    await queryRunner.query(`DROP TABLE \`favorite\``);
    await queryRunner.query(`DROP TABLE \`product\``);
    await queryRunner.query(`DROP TABLE \`order_item\``);
    await queryRunner.query(`DROP TABLE \`orders\``);
    await queryRunner.query(`DROP TABLE \`address\``);
    await queryRunner.query(`DROP TABLE \`sector\``);
    await queryRunner.query(`DROP TABLE \`state\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_e12875dfb3b1d92d7d7c5377e2\` ON \`user\``,
    );
    await queryRunner.query(`DROP TABLE \`user\``);
    await queryRunner.query(`DROP TABLE \`profile\``);
    await queryRunner.query(
      `DROP INDEX \`IDX_4832be692a2dc63d67e8e93c75\` ON \`feature\``,
    );
    await queryRunner.query(`DROP TABLE \`feature\``);
  }
}
