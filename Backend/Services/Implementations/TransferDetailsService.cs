using Backend.Data;
using Backend.Helpers;
using Backend.Models.Dtos;
using Backend.Models.DTOs;
using Backend.Models.Entities;
using Backend.Services.Interfaces;
using iText.Commons.Internal.Runtime;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using System.Data;

namespace Backend.Services.Implementations
{
    public class TransferDetailsService : ITransferDetailsService
    {


        private readonly ApplicationDbContext _context;
        public TransferDetailsService(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<ApiResponse<List<TransferTypeDTO>>> GetAllTransferType()
        {
            try
            {
                var list = await _context.TransferType.AsNoTracking().Select(x => new TransferTypeDTO
                {
                    ID = x.ID,
                    TransferTypeName = x.TransferTypeName,
                })
                    .ToListAsync();

                return ApiResponse<List<TransferTypeDTO>>.Ok(list, "Plans fetched successfully");
            }
            catch (Exception ex)
            {
                return ApiResponse<List<TransferTypeDTO>>.Fail(ex.Message);
            }
        }

        public async Task<ApiResponse<TransferDetailsDTO>> SubmitTransferAsync(TransferDetailsDTO dto)
        {
            try
            {
                var transfer = new TransferDetails
                {
                    //AllotteeCode = dto.PropertyCode,
                    //PropertyID = dto.PropertyId,
                    MandiId = dto.MandiId,
                    BranchId = dto.BranchId,
                    DistrictId = dto.DistrictId,
                    PlotTypeId = dto.PlotTypeId,
                    PlotSize = dto.PlotSize,
                    PlotNo = dto.PlotNo,
                    AllotteeName = dto.CurrentOwnerName,
                    AllotteeFatherName = dto.FatherHusbandName,
                    AllotteeMobileNo = dto.MobileNumber,
                    AllotteeEmail = dto.Email,
                    AllotteeStateId = dto.OwnerStateID,
                    AllotteeDistrictId = dto.OwnerDistrtictID,
                    AllotteeCityId = dto.OwnerCityID,
                    AllotteeAddress = dto.Address,
                    AadharNumber = dto.AadhaarNumber,
                    PanNumber = dto.PanNumber,
                    TransferTypeID = dto.TransferTypeID,
                    WillOption = dto.WillOption,

                    LastPaymentReceipt = dto.LastPaymentReceipt,
                    NoDueCertificate = dto.NoDueCertificate,
                    //BForm = dto.BForm,
                    ConveyanceDeed = dto.ConveyanceDeed,
                    SaleDeed = dto.SaleDeed,
                    PermissionToSellCertificate = dto.PermissionToSellCertificate,
                    PartnershipDeed = dto.PartnershipDeed,
                    NOCFromConcernedBank = dto.NOCFromConcernedBank,
                    DeathCertificate = dto.DeathCertificate,
                    LegalHeirCertificate = dto.LegalHeirCertificate,
                    PowerOfAttorney = dto.PowerOfAttorney,
                    RequiredNotarizedDocument = dto.RequiredNotarizedDocument,

                    Status = 1,
                    IsActive = true,
                    IsDeleted = false,
                    CreatedBy = dto.CreatedBy,
                    CreatedDate = DateTime.Now,
                    //SessionId = dto.SessionId
                };

                _context.TransferDetails.Add(transfer);
                await _context.SaveChangesAsync();
                if (!string.IsNullOrEmpty(dto.CreatedBy))
                {
                    var applicantId = dto.CreatedBy;
                    IQueryable<UserDocument>? docsQuery = null;

                    if (!string.IsNullOrWhiteSpace(dto.SessionId))
                    {
                        docsQuery = _context.UserDocuments.Where(d => d.TempSessionId == dto.SessionId && d.IsTransferDocument==true && d.CreatedBy == null);
                    }
                    else if (dto.DocumentIds != null && dto.DocumentIds.Any())
                    {
                        docsQuery = _context.UserDocuments.Where(d => dto.DocumentIds.Contains(d.UserDocumentId) && d.IsTransferDocument == true && d.CreatedBy == null);
                    }

                    if (docsQuery != null)
                    {
                        var docsToLink = await docsQuery.ToListAsync();
                        foreach (var doc in docsToLink)
                        {
                            doc.CreatedBy = applicantId;
                            doc.TransferID = transfer.ID;
                        }
                        if (docsToLink.Any())
                        {
                            await _context.SaveChangesAsync();
                        }
                    }
                }


                return ApiResponse<TransferDetailsDTO>.Ok(dto, "Transfer submitted successfully.");
            }
            catch (Exception ex)
            {
                var msg = ex.Message;

                if (ex.InnerException != null)
                    msg += " | " + ex.InnerException.Message;

                return ApiResponse<TransferDetailsDTO>.Fail(msg);
            }
        }


        public async Task<ApiResponse<List<TransferDetailsDTO>>>GetTransferPropertyVerificationAsync(string? userid,string? searchCode,int districtId,int branchId,int mandiid)
        {
            try
            {
                var result = new List<TransferDetailsDTO>();

                await using var connection = _context.Database.GetDbConnection();

                if (connection.State != ConnectionState.Open)
                    await connection.OpenAsync();

                await using var command = connection.CreateCommand();

                command.CommandText = "SP_GetTransferPropertyVerification";
                command.CommandType = CommandType.StoredProcedure;

                command.Parameters.Add(new SqlParameter("@UserId",
                    (object?)userid ?? DBNull.Value));

                command.Parameters.Add(new SqlParameter("@SearchCode",
                    (object?)searchCode ?? DBNull.Value));

                command.Parameters.Add(new SqlParameter("@DistrictId", districtId));

                command.Parameters.Add(new SqlParameter("@BranchId", branchId));

                command.Parameters.Add(new SqlParameter("@MandiId", mandiid));

                await using var reader = await command.ExecuteReaderAsync();


                while (await reader.ReadAsync())
                {
                    var dto = new TransferDetailsDTO
                    {
                        Id = reader["Id"] == DBNull.Value
                            ? 0 : Convert.ToInt32(reader["Id"]),

                        ApplicantId = reader["ApplicantId"] == DBNull.Value
                            ? null : Convert.ToInt32(reader["ApplicantId"]),

                        PropertyId = reader["PropertyID"] == DBNull.Value
                            ? null : Convert.ToInt32(reader["PropertyID"]),

                        PropertyCode = reader["PropertyCode"] == DBNull.Value
                         ? null : reader["PropertyCode"].ToString(),

                        MandiId = reader["MandiId"] == DBNull.Value
                            ? 0 : Convert.ToInt32(reader["MandiId"]),

                        BranchId = reader["BranchId"] == DBNull.Value
                            ? 0 : Convert.ToInt32(reader["BranchId"]),

                        DistrictId = reader["DistrictId"] == DBNull.Value
                            ? 0 : Convert.ToInt32(reader["DistrictId"]),

                        PlotTypeId = reader["PlotTypeId"] == DBNull.Value
                            ? null : Convert.ToInt32(reader["PlotTypeId"]),

                        PlotSize = reader["PlotSize"] == DBNull.Value
                            ? null : reader["PlotSize"].ToString(),

                        PlotNo = reader["PlotNo"] == DBNull.Value
                            ? null : Convert.ToInt32(reader["PlotNo"]),

                        // Owner Information
                        CurrentOwnerName = reader["AllotteeName"] == DBNull.Value
                            ? null : reader["AllotteeName"].ToString(),

                        FatherHusbandName = reader["AllotteeFatherName"] == DBNull.Value
                            ? null : reader["AllotteeFatherName"].ToString(),

                        MobileNumber = reader["AllotteeMobileNo"] == DBNull.Value
                            ? null : reader["AllotteeMobileNo"].ToString(),

                        Email = reader["AllotteeEmail"] == DBNull.Value
                            ? null : reader["AllotteeEmail"].ToString(),

                        OwnerStateID = reader["AllotteeStateId"] == DBNull.Value
                            ? null : Convert.ToInt32(reader["AllotteeStateId"]),

                        OwnerDistrtictID = reader["AllotteeDistrictId"] == DBNull.Value
                            ? null : Convert.ToInt32(reader["AllotteeDistrictId"]),

                        OwnerCityID = reader["AllotteeCityId"] == DBNull.Value
                            ? null : Convert.ToInt32(reader["AllotteeCityId"]),

                        Address = reader["AllotteeAddress"] == DBNull.Value
                            ? null : reader["AllotteeAddress"].ToString(),

                        AadhaarNumber = reader["AadharNumber"] == DBNull.Value
                            ? null : reader["AadharNumber"].ToString(),

                        PanNumber = reader["PanNumber"] == DBNull.Value
                            ? null : reader["PanNumber"].ToString(),

                        // Master Names
                        DistrictName = reader["DistrictName"] == DBNull.Value
                            ? null : reader["DistrictName"].ToString(),

                        BranchName = reader["BranchName"] == DBNull.Value
                            ? null : reader["BranchName"].ToString(),

                        MandiName = reader["MandiName"] == DBNull.Value
                            ? null : reader["MandiName"].ToString(),

                        PlotType = reader["PlotType"] == DBNull.Value
                            ? null : reader["PlotType"].ToString(),

                        OwnerStateName = reader["OwnerState"] == DBNull.Value
                            ? null : reader["OwnerState"].ToString(),

                        OwnerDistrtictName = reader["OwnerDistrict"] == DBNull.Value
                            ? null : reader["OwnerDistrict"].ToString(),

                        OwnerCityName = reader["OwnerCity"] == DBNull.Value
                            ? null : reader["OwnerCity"].ToString(),

                        // Verification Status
                        Status = reader["Status"] == DBNull.Value
                            ? null : Convert.ToInt32(reader["Status"]),

                        CreatedBy = reader["CreatedBy"] == DBNull.Value
                            ? null : reader["CreatedBy"].ToString(),

                        CreatedDate = reader["CreatedDate"] == DBNull.Value
                            ? null : Convert.ToDateTime(reader["CreatedDate"]),

                        Remarks = reader["Remarks"] == DBNull.Value
                            ? null : reader["Remarks"].ToString(),

                        // Uploaded Documents (BIT columns)
                        LastPaymentReceipt = reader["LastPaymentReceipt"] == DBNull.Value
                            ? null : Convert.ToBoolean(reader["LastPaymentReceipt"]),

                        NoDueCertificate = reader["NoDueCertificate"] == DBNull.Value
                            ? null : Convert.ToBoolean(reader["NoDueCertificate"]),

                        //BForm = reader["BForm"] == DBNull.Value
                        //    ? null : Convert.ToBoolean(reader["BForm"]),

                        ConveyanceDeed = reader["ConveyanceDeed"] == DBNull.Value
                            ? null : Convert.ToBoolean(reader["ConveyanceDeed"]),

                        SaleDeed = reader["SaleDeed"] == DBNull.Value
                            ? null : Convert.ToBoolean(reader["SaleDeed"]),

                        PermissionToSellCertificate = reader["PermissionToSellCertificate"] == DBNull.Value
                            ? null : Convert.ToBoolean(reader["PermissionToSellCertificate"]),

                        PartnershipDeed = reader["PartnershipDeed"] == DBNull.Value
                            ? null : Convert.ToBoolean(reader["PartnershipDeed"]),

                        NOCFromConcernedBank = reader["NOCFromConcernedBank"] == DBNull.Value
                            ? null : Convert.ToBoolean(reader["NOCFromConcernedBank"]),

                        DeathCertificate = reader["DeathCertificate"] == DBNull.Value
                            ? null : Convert.ToBoolean(reader["DeathCertificate"]),

                        LegalHeirCertificate = reader["LegalHeirCertificate"] == DBNull.Value
                            ? null : Convert.ToBoolean(reader["LegalHeirCertificate"]),

                        PowerOfAttorney = reader["PowerOfAttorney"] == DBNull.Value
                            ? null : Convert.ToBoolean(reader["PowerOfAttorney"]),

                        RequiredNotarizedDocument = reader["RequiredNotarizedDocument"] == DBNull.Value
                            ? null : Convert.ToBoolean(reader["RequiredNotarizedDocument"]),

                        // Transfer Information
                        TransferTypeID = reader["TransferTypeID"] == DBNull.Value
                            ? null : Convert.ToInt32(reader["TransferTypeID"]),

                        WillOption = reader["WillOption"] == DBNull.Value
                            ? null : Convert.ToBoolean(reader["WillOption"]),

                        // User Information
                        UserId = reader["UserId"] == DBNull.Value
                            ? null : reader["UserId"].ToString(),

                        RoleName = reader["RoleName"] == DBNull.Value
                            ? null : reader["RoleName"].ToString(),

                        ModifiedUserName = reader["ModifiedUserName"] == DBNull.Value
                            ? null : reader["ModifiedUserName"].ToString(),

                        Label = reader["Label"] == DBNull.Value
                            ? null : reader["Label"].ToString(),

                        LoggedInUserRole = reader["LoggedInUserRole"] == DBNull.Value
                            ? null : reader["LoggedInUserRole"].ToString()
                    };

                    result.Add(dto);
                }

                return ApiResponse<List<TransferDetailsDTO>>.Ok(result,"Transfer property verification data fetched successfully.");

            }
            catch (Exception ex)
            {
                return ApiResponse<List<TransferDetailsDTO>>.Fail(
                    $"Error while fetching transfer property verification data: {ex.Message}");
            }
        }

        public async Task<ApiResponse<bool>> VerifyByClerkForTransferProperty(ClerkVerificationDto dto)
        {
            try
            {
                var record = await _context.TransferDetails.FirstOrDefaultAsync(x => x.ID == dto.Id );

                if (record == null)
                    return ApiResponse<bool>.Fail("Record not found");

                if (dto.Decision == "sendback" && string.IsNullOrWhiteSpace(dto.Remarks))
                    return ApiResponse<bool>.Fail("Remarks required for send back");

                string role = string.IsNullOrWhiteSpace(dto.Role) ? "Clerk" : dto.Role;

                if (role.Equals("Clerk", StringComparison.OrdinalIgnoreCase))
                {
                    if (record.Status == 2)
                        return ApiResponse<bool>.Fail("Already verified by clerk");

                    if (dto.Decision == "approve")
                    {
                        record.Status = 2;
                    }
                    else if (dto.Decision == "sendback")
                    {
                        record.Status = 7;
                        record.Remarks = dto.Remarks;
                    }

                    else
                    {
                        return ApiResponse<bool>.Fail("Invalid decision");
                    }
                }
                else if (role.Equals("Senior Assistant", StringComparison.OrdinalIgnoreCase))
                {
                    if (record.Status == 3)
                        return ApiResponse<bool>.Fail("Already verified by assistant");

                    if (dto.Decision == "approve")
                    {
                        record.Status = 3;
                    }
                    else if (dto.Decision == "sendback")
                    {
                        record.Status = 7;
                        record.Remarks = dto.Remarks;
                    }
                    else if (dto.Decision == "reject")
                    {
                        record.Status = 8;
                        record.Remarks = dto.Remarks;
                    }
                    else
                    {
                        return ApiResponse<bool>.Fail("Invalid decision");
                    }
                }
                else
                {
                    return ApiResponse<bool>.Fail("Invalid role for verification");
                }

                record.ModifiedBy = dto.ModifiedBy;
                record.ModifiedDate = DateTime.Now;

                await _context.SaveChangesAsync();

                return ApiResponse<bool>.Ok(true, "Action completed successfully");
            }
            catch (Exception ex)
            {
                var message = ex.Message;
                if (ex.InnerException != null)
                {
                    message += " | Inner: " + ex.InnerException.Message;
                    if (ex.InnerException.InnerException != null)
                    {
                        message += " | Detail: " + ex.InnerException.InnerException.Message;
                    }
                }
                return ApiResponse<bool>.Fail(message);
            }
        }

        public async Task<ApiResponse<List<UserDocumentDto>>>GetDocumentsByApplicantIdAsync(string applicantId,int transferId, int? documentCategoryId)
        {
            try
            {
                var query = _context.UserDocuments.AsNoTracking().Where(x =>x.CreatedBy == applicantId && x.TransferID == transferId && x.IsTransferDocument==true && x.IsActive == true &&  x.IsDeleted == false);

                if (documentCategoryId.HasValue)
                {
                    query = query.Where(x =>x.DocumentCategoryId == documentCategoryId.Value);
                }

                var documents = await query.OrderByDescending(x => x.CreatedDate)
                    .Select(x => new UserDocumentDto
                    {
                        UserDocumentId = x.UserDocumentId,
                        ApplicantId = x.ApplicantId,
                        DocumentCategoryId = x.DocumentCategoryId,
                        DocumentTypeId = x.DocumentTypeId,
                        DocumentNumber = x.DocumentNumber,
                        OriginalFileName = x.OriginalFileName,
                        StoredFileName = x.StoredFileName,
                        FileExtension = x.FileExtension,
                        FileSize = x.FileSize,
                        RelativePath = x.RelativePath,
                        FolderPath = x.FolderPath,
                        ContentType = x.ContentType,
                        CreatedDate=x.CreatedDate
                    })
                    .ToListAsync();

                return ApiResponse<List<UserDocumentDto>>.Ok(  documents,  "Documents fetched successfully.");
            }
            catch (Exception ex)
            {
                return ApiResponse<List<UserDocumentDto>>.Fail(
                    "Error fetching documents: " + ex.Message);
            }
        }

        public async Task<ApiResponse<TransferPropertySlotDto>> TransferSlotAsync(TransferPropertySlotDto dto)
        {
            try
            {
                var transferExists = await _context.TransferDetails.AnyAsync(x => x.ID == dto.TransferID);

                if (!transferExists)
                {
                    return ApiResponse<TransferPropertySlotDto>.Fail(
                        "Transfer details not found for this property.");
                }
                var slot = new TransferPropertySlot();

                // UPDATE
                if (dto.SlotId > 0)
                {
                    slot = await _context.TransferPropertySlot .FirstOrDefaultAsync(x => x.SlotId == dto.SlotId);

                    if (slot == null)
                    {
                        return ApiResponse<TransferPropertySlotDto>.Fail(
                            "Transfer slot not found.");
                    }

                    slot.PropertyId = dto.PropertyId;
                    slot.PropertyCode = dto.PropertyCode;
                    slot.TransferID = dto.TransferID;
                    slot.SlotDate = dto.SlotDate;
                    slot.SlotTime = dto.SlotTime;
                    slot.ModifiedBy = dto.ModifiedBy;
                    slot.ModifiedDate = DateTime.UtcNow;
                }
                // INSERT
                else
                {
                    int year = DateTime.Now.Year;

                    string? lastToken = await _context.TransferPropertySlot
                        .OrderByDescending(x => x.SlotToken)
                        .Select(x => x.SlotToken)
                        .FirstOrDefaultAsync();

                    int nextNumber = 1;

                    if (!string.IsNullOrEmpty(lastToken) && lastToken.StartsWith(year + "-"))
                    {
                        nextNumber = Convert.ToInt32(lastToken.Split('-')[1]) + 1;
                    }

                    string token = $"{year}-{nextNumber}";
                    slot = new TransferPropertySlot
                    {
                        PropertyId = dto.PropertyId,
                        PropertyCode = dto.PropertyCode,
                        TransferID = dto.TransferID,
                        SlotToken = token,
                        SlotDate = dto.SlotDate,
                        SlotTime = dto.SlotTime,
                        IsActive = true,
                        CreatedBy = dto.CreatedBy,
                        CreatedDate = DateTime.UtcNow
                    };

                    _context.TransferPropertySlot.Add(slot);
                }

                await _context.SaveChangesAsync();

                dto.SlotId = slot.SlotId;
                dto.SlotToken = slot.SlotToken;

                return ApiResponse<TransferPropertySlotDto>.Ok(
                    dto, dto.SlotId > 0
                        ? "Transfer slot updated successfully.": "Transfer slot saved successfully."
                );
            }
            catch (Exception ex)
            {
                return ApiResponse<TransferPropertySlotDto>.Fail(
                    "Error saving transfer slot: " + ex.Message);
            }
        }



        public async Task<ApiResponse<bool>> VerifyByClerkForTransferProperty1(ClerkVerificationDto dto)
        {
            try
            {
                var record = await _context.TransferDetails.FirstOrDefaultAsync(x => x.ID == dto.Id);

                if (record == null)
                    return ApiResponse<bool>.Fail("Record not found");

                if (string.IsNullOrWhiteSpace(dto.Decision))
                    return ApiResponse<bool>.Fail("Decision is required");

                string role = string.IsNullOrWhiteSpace(dto.Role) ? "Clerk" : dto.Role.Trim();

                string decision = dto.Decision.Trim().ToLowerInvariant();

                if ((decision == "sendback" || decision == "reject") && string.IsNullOrWhiteSpace(dto.Remarks))
                {
                    return ApiResponse<bool>.Fail("Remarks required");
                }

                if (role.Equals("Clerk", StringComparison.OrdinalIgnoreCase))
                {
                    bool isNewApplication = record.Status == 1;

                    bool isSentBackBySuperintendent = false;

                    if (record.Status == 7 &&
                        !string.IsNullOrWhiteSpace(record.ModifiedBy))
                    {
                           var lastActionRole = await (from ur in _context.Set<IdentityUserRole<string>>()
                                            join r in _context.Set<IdentityRole>()
                                                on ur.RoleId equals r.Id
                                            where ur.UserId == record.ModifiedBy
                                            select r.Name
                                        ).FirstOrDefaultAsync();
                    }

                    if (!isNewApplication && !isSentBackBySuperintendent)
                    {
                        return ApiResponse<bool>.Fail(
                            "Application is not pending for Clerk verification");
                    }

                    if (decision == "approve")
                    {
                        record.Status = 2;
                        record.Remarks = null;
                    }
                    else if (decision == "sendback")
                    {
                        record.Status = 7;
                        record.Remarks = dto.Remarks;
                    }
                    else
                    {
                        return ApiResponse<bool>.Fail("Invalid decision");
                    }
                }

                else if (role.Equals("Senior Assistant", StringComparison.OrdinalIgnoreCase))
                {
                    if (decision == "approve")
                    {
                        record.Status = 3;
                        record.Remarks = null;
                    }
                    else if (decision == "sendback")
                    {
                        record.Status = 7;
                        record.Remarks = dto.Remarks;
                    }
                    else
                    {
                        return ApiResponse<bool>.Fail("Invalid decision");
                    }
                }
                else
                {
                    return ApiResponse<bool>.Fail("Invalid role for verification");
                }

                record.ModifiedBy = dto.ModifiedBy;
                record.ModifiedDate = DateTime.Now;

                await _context.SaveChangesAsync();

                return ApiResponse<bool>.Ok(true, "Action completed successfully");
            }
            catch (Exception ex)
            {
                return ApiResponse<bool>.Fail(ex.Message);
            }
        }

    }
}

