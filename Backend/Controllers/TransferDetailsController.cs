using Backend.Models.DTOs;
using Backend.Services.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class TransferDetailsController : ControllerBase
    {
        private readonly ITransferDetailsService _transferService;

        public TransferDetailsController(ITransferDetailsService transferService)
        {
            _transferService = transferService;
        }

        [HttpGet("GetAllTransferType")]
        public async Task<IActionResult> GetAllTransferType()
        {
            var response = await _transferService.GetAllTransferType();
            return Ok(response);
        }

        [HttpPost("SubmitTransfer")]
        public async Task<IActionResult> SubmitTransfer([FromBody] TransferDetailsDTO dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var result = await _transferService.SubmitTransferAsync(dto);

            if (!result.Success)
                return BadRequest(result);

            return Ok(result);
        }

        [HttpGet("GetTransferPropertyVerification")]
        public async Task<IActionResult> GetTransferPropertyVerification(string? userid, string? searchCode, int districtId = 0, int branchId = 0, int mandiid = 0)
        {
            var response = await _transferService.GetTransferPropertyVerificationAsync(userid, searchCode, districtId, branchId, mandiid);

            return Ok(response);
        }
    }
}
