// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "@openzeppelin/contracts/access/Ownable.sol";

contract SaadLone_SupplyChain is Ownable {
// Supply Chain contract to manage products and their statuses

    constructor() Ownable(msg.sender) {}

    //  Roles
    enum Role { Manufacturer, Distributor, Retailer, Customer }
    mapping (address => Role) public roles;

    modifier OnlyRole(Role _role) {
        require(roles[msg.sender] == _role, "Access denied: Incorrect role");
        _;
    }

    //  Product
    enum Status { Manufactured, InTransit, Delivered, Sold }

    struct Product {
        string name;
        string description;
        Status status;
        address currentOwner;
    }

    struct PaymentStatus {
        uint256 amountPaid;  // Amount paid
        bool paid;
    }


    // Product Data
    mapping(uint256 => Product) public products;
    uint256 private nextProductId;
    mapping (uint256 => uint256 ) public productPrices;
    mapping ( uint256 => address ) public productManufacturers;

    // Retailer payments
    mapping(address => mapping(uint256 => PaymentStatus)) public retailerPayments;

    // Customer payments
    mapping(address => mapping(uint256 => PaymentStatus)) public customerPayments;

    // User balances
    mapping(address => mapping(uint256 => uint256)) public userBalances;


    uint256 public shippingFee = 0.01 ether;
    uint256 public retailerMargin = 0.05 ether;

    function getTotalPrice(uint256 _productId) public view returns (uint256) {
        return productPrices[_productId] + shippingFee + retailerMargin;
    }

    // Events
    event ProductRegistered(uint256 indexed productId, string name, address indexed owner);
    event ProductOwnershipTransferred(uint256 indexed productId, address indexed from, address indexed to, uint256 timestamp);
    event ProductPurchased(uint256 indexed productId, address indexed buyer, uint256 timestamp);

    // Role Management
    function registerRole(address _user, Role _role) public  onlyOwner {
        roles[_user] = _role;
    }

    // helpers
    function getProduct(uint256 _productId) public view returns (Product memory) {
        return products[_productId];
    }

    function hasCustomerPaid(address _customer, uint256 _productId) public view returns (bool) {
        return customerPayments[_customer][_productId].paid;
    }

    // Product Management
    function registerProduct(string memory _name, string memory _description, uint256 _price) public OnlyRole(Role.Manufacturer) {
        uint256 productId = nextProductId++;
        products[productId] = Product(_name, _description, Status.Manufactured, msg.sender);
        productManufacturers[productId] = msg.sender;
        productPrices[productId] = _price;
        emit ProductRegistered(productId, _name, msg.sender);
    }

    function transferOwnership(uint256 _productId, address  _to , Status _status) private  {
        Product storage p = products[_productId];
        require(p.currentOwner == msg.sender, "Only current owner can transfer ownership");
        p.currentOwner = _to;
        p.status = _status;
        emit ProductOwnershipTransferred(_productId, msg.sender, _to, block.timestamp);
    }

    // Manufacturer to Distributor
    function deliverToDistributor(uint256 _productId, address _distributor) public OnlyRole(Role.Manufacturer) {
        require(roles[_distributor] == Role.Distributor, "Recipient must be a Distributor" );
        transferOwnership(_productId, _distributor, Status.InTransit);
    }

    // Distributor to Retailer

    function receiverProductFromDistributor(uint256 _productId) public payable OnlyRole(Role.Retailer) {
        // Check product is currently owned by a distributor
        require(roles[products[_productId].currentOwner] == Role.Distributor, "Product must be owned by a distributor");
        require(products[_productId].status == Status.InTransit, "Product must be in transit");

        //Calculate retailer payment
        uint256 totalPrice = productPrices[_productId] + shippingFee;
        require(msg.value >= totalPrice, "Insufficient payment");
        // Mark payment received
        retailerPayments[msg.sender][_productId] = PaymentStatus(msg.value, true);

        // Credit Manufacturer with product price
        userBalances[productManufacturers[_productId]][_productId] += productPrices[_productId];

        // Credit Distributor with shipping fee
        userBalances[products[_productId].currentOwner][_productId] += shippingFee;
    }

    function deliverToRetailer(uint256 _productId, address _retailer) public OnlyRole(Role.Distributor) {
        require(roles[_retailer] == Role.Retailer, "Recipient must be a Retailer");
        require(retailerPayments[_retailer][_productId].paid, "Retailer has not paid for the product");

        // Transfer ownership (no payment here, distributor withdraws later)
        transferOwnership(_productId, _retailer, Status.Delivered);
    }

    // Retailer to Customer
    function purchaseProduct(uint256 _productId) public payable OnlyRole(Role.Customer) {
        // Check product is currently owned by a retailer
        require(roles[products[_productId].currentOwner] == Role.Retailer, "Product must be owned by a retailer");
        require(products[_productId].status == Status.Delivered, "Product must be delivered to retailer");

        uint256 totalPrice = getTotalPrice(_productId);
        require(msg.value >= totalPrice, "Insufficient payment");

        // Hold Payment (includes their margin) for Retailer
        userBalances[products[_productId].currentOwner][_productId] += totalPrice;

        // Mark payment received
        customerPayments[msg.sender][_productId] = PaymentStatus(msg.value, true);
    }

    function sellToCustomer(uint256 _productId, address _customer) public OnlyRole(Role.Retailer) {
        // Check product is delivered to retailer
        require(products[_productId].status == Status.Delivered, "Product must be delivered to retailer");
        require(products[_productId].currentOwner == msg.sender, "You don't own this product");
        require(roles[_customer] == Role.Customer && customerPayments[_customer][_productId].paid, "Customer has not paid for the product");

        // Transfer ownership (no payment here, retailer withdraws later)
        transferOwnership(_productId, _customer, Status.Sold);

        emit ProductPurchased(_productId, _customer, block.timestamp);
    }

    // Withdraw function for all parties to claim their earnings
    function withdraw(uint256 _productId) public {
        uint256 amount = userBalances[msg.sender][_productId];
        require(amount > 0, "No funds to withdraw");

        userBalances[msg.sender][_productId] = 0;

        (bool success, ) = payable(msg.sender).call{value: amount}("");
        require(success, "Withdrawal failed");
    }

    // Additional functions like tracking, reporting can be added here


}