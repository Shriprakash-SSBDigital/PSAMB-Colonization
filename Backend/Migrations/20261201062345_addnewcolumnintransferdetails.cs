using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Backend.Migrations
{
    /// <inheritdoc />
    public partial class addnewcolumnintransferdetails : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "AllotteeCode",
                table: "TransferDetails",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CreatedBy",
                table: "TransferDetails",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "CreatedDate",
                table: "TransferDetails",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsActive",
                table: "TransferDetails",
                type: "bit",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsDeleted",
                table: "TransferDetails",
                type: "bit",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ModifiedBy",
                table: "TransferDetails",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ModifiedDate",
                table: "TransferDetails",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "PowerOfAttorney",
                table: "TransferDetails",
                type: "bit",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "PropertyID",
                table: "TransferDetails",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Remarks",
                table: "TransferDetails",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "RequiredNotarizedDocument",
                table: "TransferDetails",
                type: "bit",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "Status",
                table: "TransferDetails",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "WillOption",
                table: "TransferDetails",
                type: "bit",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AllotteeCode",
                table: "TransferDetails");

            migrationBuilder.DropColumn(
                name: "CreatedBy",
                table: "TransferDetails");

            migrationBuilder.DropColumn(
                name: "CreatedDate",
                table: "TransferDetails");

            migrationBuilder.DropColumn(
                name: "IsActive",
                table: "TransferDetails");

            migrationBuilder.DropColumn(
                name: "IsDeleted",
                table: "TransferDetails");

            migrationBuilder.DropColumn(
                name: "ModifiedBy",
                table: "TransferDetails");

            migrationBuilder.DropColumn(
                name: "ModifiedDate",
                table: "TransferDetails");

            migrationBuilder.DropColumn(
                name: "PowerOfAttorney",
                table: "TransferDetails");

            migrationBuilder.DropColumn(
                name: "PropertyID",
                table: "TransferDetails");

            migrationBuilder.DropColumn(
                name: "Remarks",
                table: "TransferDetails");

            migrationBuilder.DropColumn(
                name: "RequiredNotarizedDocument",
                table: "TransferDetails");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "TransferDetails");

            migrationBuilder.DropColumn(
                name: "WillOption",
                table: "TransferDetails");
        }
    }
}
