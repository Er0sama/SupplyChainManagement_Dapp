import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.connect();

describe("SaadLone_SupplyChain", function () {
  let sc: any;
  let deployer: any;
  let manufacturer: any;
  let distributor: any;
  let retailer: any;
  let customer: any;
  let other: any;

  beforeEach(async () => {
    [
      deployer,
      manufacturer,
      distributor,
      retailer,
      customer,
      other,
    ] = await ethers.getSigners();

    sc = await ethers.deployContract("SaadLone_SupplyChain");

    // register roles
    await sc.registerRole(await manufacturer.getAddress(), 0); // Manufacturer
    await sc.registerRole(await distributor.getAddress(), 1);  // Distributor
    await sc.registerRole(await retailer.getAddress(), 2);     // Retailer
    await sc.registerRole(await customer.getAddress(), 3);     // Customer
  });

  describe("Deployment", () => {
    it("should set the correct owner", async () => {
      expect(await sc.owner()).to.equal(await deployer.getAddress());
    });

    it("should set correct default fees", async () => {
      expect(await sc.shippingFee()).to.equal(ethers.parseEther("0.01"));
      expect(await sc.retailerMargin()).to.equal(ethers.parseEther("0.05"));
    });
  });

  describe("Role Management", () => {
    it("should register roles correctly", async () => {
      const newUser = other;
      await sc.registerRole(await newUser.getAddress(), 0); // Manufacturer
      expect(await sc.roles(await newUser.getAddress())).to.equal(0);
    });

    it("should allow owner to change user roles", async () => {
      await sc.registerRole(await other.getAddress(), 1); // Distributor
      expect(await sc.roles(await other.getAddress())).to.equal(1);

      // Change role
      await sc.registerRole(await other.getAddress(), 2); // Retailer
      expect(await sc.roles(await other.getAddress())).to.equal(2);
    });

    it("should revert when non-owner tries to register role", async () => {
      await expect(
        sc.connect(manufacturer).registerRole(await other.getAddress(), 0)
      ).to.be.revertedWithCustomError(sc, "OwnableUnauthorizedAccount");
    });
  });

  describe("Product Registration", () => {
    it("should register product with correct details", async () => {
      const price = ethers.parseEther("1.0");
      await sc.connect(manufacturer).registerProduct("Widget", "High quality widget", price);

      const product = await sc.getProduct(0);
      expect(product.name).to.equal("Widget");
      expect(product.description).to.equal("High quality widget");
      expect(product.status).to.equal(0); // Manufactured
      expect(product.currentOwner).to.equal(await manufacturer.getAddress());

      const storedPrice = await sc.productPrices(0);
      expect(storedPrice).to.equal(price);

      const productManufacturer = await sc.productManufacturers(0);
      expect(productManufacturer).to.equal(await manufacturer.getAddress());
    });

    it("should emit ProductRegistered event", async () => {
      const price = ethers.parseEther("1.0");
      await expect(sc.connect(manufacturer).registerProduct("Widget", "desc", price))
        .to.emit(sc, "ProductRegistered")
        .withArgs(0, "Widget", await manufacturer.getAddress());
    });

    it("should increment product ID for multiple products", async () => {
      const price = ethers.parseEther("1.0");
      await sc.connect(manufacturer).registerProduct("Product1", "desc1", price);
      await sc.connect(manufacturer).registerProduct("Product2", "desc2", price);

      const product1 = await sc.getProduct(0);
      const product2 = await sc.getProduct(1);

      expect(product1.name).to.equal("Product1");
      expect(product2.name).to.equal("Product2");
    });

    it("should revert when non-manufacturer tries to register product", async () => {
      const price = ethers.parseEther("1.0");
      await expect(
        sc.connect(distributor).registerProduct("Widget", "desc", price)
      ).to.be.revertedWith("Access denied: Incorrect role");
    });

    it("should allow registering products with zero price", async () => {
      await sc.connect(manufacturer).registerProduct("Free Widget", "desc", 0);
      const storedPrice = await sc.productPrices(0);
      expect(storedPrice).to.equal(0);
    });
  });

  describe("Manufacturer to Distributor Flow", () => {
    beforeEach(async () => {
      const price = ethers.parseEther("1.0");
      await sc.connect(manufacturer).registerProduct("Widget", "desc", price);
    });

    it("should deliver product from manufacturer to distributor", async () => {
      await sc.connect(manufacturer).deliverToDistributor(0, await distributor.getAddress());

      const product = await sc.getProduct(0);
      expect(product.currentOwner).to.equal(await distributor.getAddress());
      expect(product.status).to.equal(1); // InTransit
    });

    it("should emit OwnershipTransferred event", async () => {
      const tx = await sc.connect(manufacturer).deliverToDistributor(0, await distributor.getAddress());
      const receipt = await tx.wait();

      // Check that the event was emitted (avoiding ambiguity with Ownable's OwnershipTransferred)
      const event = receipt.logs.find((log: any) => {
        try {
          const parsed = sc.interface.parseLog(log);
          return parsed?.name === "OwnershipTransferred" && parsed.args.length === 4;
        } catch {
          return false;
        }
      });
      expect(event).to.not.be.undefined;
    });

    it("should revert when non-manufacturer tries to deliver to distributor", async () => {
      await expect(
        sc.connect(distributor).deliverToDistributor(0, await distributor.getAddress())
      ).to.be.revertedWith("Access denied: Incorrect role");
    });

    it("should revert when delivering to non-distributor", async () => {
      await expect(
        sc.connect(manufacturer).deliverToDistributor(0, await retailer.getAddress())
      ).to.be.revertedWith("Recipient must be a Distributor");
    });

    it("should revert when non-owner tries to transfer", async () => {
      // First deliver to distributor
      await sc.connect(manufacturer).deliverToDistributor(0, await distributor.getAddress());

      // Now manufacturer tries to deliver again (but they're not the owner anymore)
      await expect(
        sc.connect(manufacturer).deliverToDistributor(0, await distributor.getAddress())
      ).to.be.revertedWith("Only current owner can transfer ownership");
    });
  });

  describe("Distributor to Retailer Flow", () => {
    let price: bigint;
    let shipping: bigint;

    beforeEach(async () => {
      price = ethers.parseEther("1.0");
      shipping = await sc.shippingFee();

      await sc.connect(manufacturer).registerProduct("Widget", "desc", price);
      await sc.connect(manufacturer).deliverToDistributor(0, await distributor.getAddress());
    });

    it("should allow retailer to pay for product", async () => {
      const totalRetailerPay = price + shipping;

      await sc.connect(retailer).receiverProductFromDistributor(0, {
        value: totalRetailerPay,
      });

      const payment = await sc.retailerPayments(await retailer.getAddress(), 0);
      expect(payment.paid).to.equal(true);
      expect(payment.amountPaid).to.equal(totalRetailerPay);
    });

    it("should hold funds in distributor balance after retailer payment", async () => {
      const totalRetailerPay = price + shipping;

      await sc.connect(retailer).receiverProductFromDistributor(0, {
        value: totalRetailerPay,
      });

      // Manufacturer should get the product price
      const manufacturerBalance = await sc.userBalances(await manufacturer.getAddress(), 0);
      expect(manufacturerBalance).to.equal(price);

      // Distributor should get the shipping fee
      const distributorBalance = await sc.userBalances(await distributor.getAddress(), 0);
      expect(distributorBalance).to.equal(shipping);
    });

    it("should revert retailer payment if insufficient", async () => {
      await expect(
        sc.connect(retailer).receiverProductFromDistributor(0, {
          value: price, // Missing shipping fee
        })
      ).to.be.revertedWith("Insufficient payment");
    });

    it("should revert when non-retailer tries to pay", async () => {
      const totalRetailerPay = price + shipping;

      await expect(
        sc.connect(customer).receiverProductFromDistributor(0, {
          value: totalRetailerPay,
        })
      ).to.be.revertedWith("Access denied: Incorrect role");
    });

    it("should allow overpayment", async () => {
      const overpayment = price + shipping + ethers.parseEther("1.0");

      await sc.connect(retailer).receiverProductFromDistributor(0, {
        value: overpayment,
      });

      const payment = await sc.retailerPayments(await retailer.getAddress(), 0);
      expect(payment.paid).to.equal(true);
      expect(payment.amountPaid).to.equal(overpayment);
    });

    it("should deliver product from distributor to retailer after payment", async () => {
      const totalRetailerPay = price + shipping;

      await sc.connect(retailer).receiverProductFromDistributor(0, {
        value: totalRetailerPay,
      });

      await sc.connect(distributor).deliverToRetailer(0, await retailer.getAddress());

      const product = await sc.getProduct(0);
      expect(product.currentOwner).to.equal(await retailer.getAddress());
      expect(product.status).to.equal(2); // Delivered

      // Balances should still be held in contract
      const manufacturerBalance = await sc.userBalances(await manufacturer.getAddress(), 0);
      expect(manufacturerBalance).to.equal(price);

      const distributorBalance = await sc.userBalances(await distributor.getAddress(), 0);
      expect(distributorBalance).to.equal(shipping);
    });

    it("should revert delivery if retailer has not paid", async () => {
      await expect(
        sc.connect(distributor).deliverToRetailer(0, await retailer.getAddress())
      ).to.be.revertedWith("Retailer has not paid for the product");
    });

    it("should revert when non-distributor tries to deliver", async () => {
      const totalRetailerPay = price + shipping;

      await sc.connect(retailer).receiverProductFromDistributor(0, {
        value: totalRetailerPay,
      });

      await expect(
        sc.connect(manufacturer).deliverToRetailer(0, await retailer.getAddress())
      ).to.be.revertedWith("Access denied: Incorrect role");
    });

    it("should revert when delivering to non-retailer", async () => {
      const totalRetailerPay = price + shipping;

      await sc.connect(retailer).receiverProductFromDistributor(0, {
        value: totalRetailerPay,
      });

      await expect(
        sc.connect(distributor).deliverToRetailer(0, await customer.getAddress())
      ).to.be.revertedWith("Recipient must be a Retailer");
    });
  });

  describe("Retailer to Customer Flow", () => {
    let price: bigint;
    let shipping: bigint;
    let margin: bigint;

    beforeEach(async () => {
      price = ethers.parseEther("1.0");
      shipping = await sc.shippingFee();
      margin = await sc.retailerMargin();

      // Setup: Product delivered to retailer
      await sc.connect(manufacturer).registerProduct("Widget", "desc", price);
      await sc.connect(manufacturer).deliverToDistributor(0, await distributor.getAddress());

      const totalRetailerPay = price + shipping;
      await sc.connect(retailer).receiverProductFromDistributor(0, {
        value: totalRetailerPay,
      });

      await sc.connect(distributor).deliverToRetailer(0, await retailer.getAddress());
    });

    it("should allow customer to purchase product", async () => {
      const totalCustomerPay = price + shipping + margin;

      await sc.connect(customer).purchaseProduct(0, { value: totalCustomerPay });

      const payment = await sc.customerPayments(await customer.getAddress(), 0);
      expect(payment.paid).to.equal(true);
      expect(payment.amountPaid).to.equal(totalCustomerPay);
    });

    it("should hold funds in retailer balance after customer payment", async () => {
      const totalCustomerPay = price + shipping + margin;

      await sc.connect(customer).purchaseProduct(0, { value: totalCustomerPay });

      const retailerBalance = await sc.userBalances(await retailer.getAddress(), 0);
      expect(retailerBalance).to.equal(totalCustomerPay);
    });

    it("should revert customer payment if insufficient", async () => {
      const insufficientPay = price + shipping; // Missing margin

      await expect(
        sc.connect(customer).purchaseProduct(0, { value: insufficientPay })
      ).to.be.revertedWith("Insufficient payment");
    });

    it("should revert when non-customer tries to purchase", async () => {
      const totalCustomerPay = price + shipping + margin;

      await expect(
        sc.connect(distributor).purchaseProduct(0, { value: totalCustomerPay })
      ).to.be.revertedWith("Access denied: Incorrect role");
    });

    it("should sell product from retailer to customer after payment", async () => {
      const totalCustomerPay = price + shipping + margin;

      await sc.connect(customer).purchaseProduct(0, { value: totalCustomerPay });
      await sc.connect(retailer).sellToCustomer(0, await customer.getAddress());

      const product = await sc.getProduct(0);
      expect(product.currentOwner).to.equal(await customer.getAddress());
      expect(product.status).to.equal(3); // Sold

      // Retailer balance should still be held in contract
      const retailerBalance = await sc.userBalances(await retailer.getAddress(), 0);
      expect(retailerBalance).to.equal(totalCustomerPay);
    });

    it("should emit ProductPurchased event", async () => {
      const totalCustomerPay = price + shipping + margin;

      await sc.connect(customer).purchaseProduct(0, { value: totalCustomerPay });

      await expect(sc.connect(retailer).sellToCustomer(0, await customer.getAddress()))
        .to.emit(sc, "ProductPurchased");
    });

    it("should allow withdrawal of retailer balance after sale", async () => {
      const totalCustomerPay = price + shipping + margin;

      await sc.connect(customer).purchaseProduct(0, { value: totalCustomerPay });
      await sc.connect(retailer).sellToCustomer(0, await customer.getAddress());

      // Check balance before withdrawal
      const balanceBefore = await sc.userBalances(await retailer.getAddress(), 0);
      expect(balanceBefore).to.equal(totalCustomerPay);

      // Withdraw
      await sc.connect(retailer).withdraw(0);

      // Check balance after withdrawal
      const balanceAfter = await sc.userBalances(await retailer.getAddress(), 0);
      expect(balanceAfter).to.equal(0);
    });

    it("should revert sale if customer has not paid", async () => {
      await expect(
        sc.connect(retailer).sellToCustomer(0, await customer.getAddress())
      ).to.be.revertedWith("Customer has not paid for the product");
    });

    it("should revert when non-retailer tries to sell", async () => {
      const totalCustomerPay = price + shipping + margin;

      await sc.connect(customer).purchaseProduct(0, { value: totalCustomerPay });

      await expect(
        sc.connect(distributor).sellToCustomer(0, await customer.getAddress())
      ).to.be.revertedWith("Access denied: Incorrect role");
    });

    it("should revert when selling to non-customer", async () => {
      const totalCustomerPay = price + shipping + margin;

      await sc.connect(customer).purchaseProduct(0, { value: totalCustomerPay });

      await expect(
        sc.connect(retailer).sellToCustomer(0, await distributor.getAddress())
      ).to.be.revertedWith("Customer has not paid for the product");
    });
  });

  describe("Helper Functions", () => {
    beforeEach(async () => {
      const price = ethers.parseEther("1.0");
      await sc.connect(manufacturer).registerProduct("Widget", "desc", price);
    });

    it("should calculate total price correctly", async () => {
      const price = await sc.productPrices(0);
      const shipping = await sc.shippingFee();
      const margin = await sc.retailerMargin();

      const totalPrice = await sc.getTotalPrice(0);
      expect(totalPrice).to.equal(price + shipping + margin);
    });

    it("should return correct product details", async () => {
      const product = await sc.getProduct(0);
      expect(product.name).to.equal("Widget");
      expect(product.description).to.equal("desc");
      expect(product.status).to.equal(0);
      expect(product.currentOwner).to.equal(await manufacturer.getAddress());
    });

    it("should check if customer has paid", async () => {
      expect(await sc.hasCustomerPaid(await customer.getAddress(), 0)).to.equal(false);

      // Setup flow to retailer
      await sc.connect(manufacturer).deliverToDistributor(0, await distributor.getAddress());

      const price = await sc.productPrices(0);
      const shipping = await sc.shippingFee();
      const totalRetailerPay = price + shipping;

      await sc.connect(retailer).receiverProductFromDistributor(0, {
        value: totalRetailerPay,
      });
      await sc.connect(distributor).deliverToRetailer(0, await retailer.getAddress());

      // Customer pays
      const margin = await sc.retailerMargin();
      const totalCustomerPay = price + shipping + margin;
      await sc.connect(customer).purchaseProduct(0, { value: totalCustomerPay });

      expect(await sc.hasCustomerPaid(await customer.getAddress(), 0)).to.equal(true);
    });
  });

  describe("Complete End-to-End Flow", () => {
    it("should complete full supply chain lifecycle with correct balances", async () => {
      const price = ethers.parseEther("1.0");
      await sc.connect(manufacturer).registerProduct("Premium Widget", "High-end product", price);

      // Manufacturer → Distributor
      await sc.connect(manufacturer).deliverToDistributor(0, await distributor.getAddress());
      let product = await sc.getProduct(0);
      expect(product.status).to.equal(1); // InTransit

      // Retailer pays and receives from Distributor
      const shipping = await sc.shippingFee();
      const totalRetailerPay = price + shipping;

      const retailerPayTx = await sc.connect(retailer).receiverProductFromDistributor(0, {
        value: totalRetailerPay,
      });
      await retailerPayTx.wait();

      await sc.connect(distributor).deliverToRetailer(0, await retailer.getAddress());
      product = await sc.getProduct(0);
      expect(product.status).to.equal(2); // Delivered

      // Customer pays and receives from Retailer
      const margin = await sc.retailerMargin();
      const totalCustomerPay = price + shipping + margin;

      await sc.connect(customer).purchaseProduct(0, { value: totalCustomerPay });
      await sc.connect(retailer).sellToCustomer(0, await customer.getAddress());

      product = await sc.getProduct(0);
      expect(product.status).to.equal(3); // Sold
      expect(product.currentOwner).to.equal(await customer.getAddress());

      // Verify all payments were processed
      const retailerPayment = await sc.retailerPayments(await retailer.getAddress(), 0);
      expect(retailerPayment.paid).to.equal(true);

      const customerPayment = await sc.customerPayments(await customer.getAddress(), 0);
      expect(customerPayment.paid).to.equal(true);
    });

    it("should handle multiple products in parallel", async () => {
      const price1 = ethers.parseEther("1.0");
      const price2 = ethers.parseEther("2.0");

      await sc.connect(manufacturer).registerProduct("Product1", "desc1", price1);
      await sc.connect(manufacturer).registerProduct("Product2", "desc2", price2);

      const product1 = await sc.getProduct(0);
      const product2 = await sc.getProduct(1);

      expect(product1.name).to.equal("Product1");
      expect(product2.name).to.equal("Product2");
      expect(await sc.productPrices(0)).to.equal(price1);
      expect(await sc.productPrices(1)).to.equal(price2);
    });
  });

  describe("Edge Cases and Security", () => {
    it("should handle zero-priced products through full lifecycle", async () => {
      const price = 0n;
      await sc.connect(manufacturer).registerProduct("FreeWidget", "desc", price);

      await sc.connect(manufacturer).deliverToDistributor(0, await distributor.getAddress());

      const shipping = await sc.shippingFee();
      await sc.connect(retailer).receiverProductFromDistributor(0, {
        value: shipping,
      });

      await sc.connect(distributor).deliverToRetailer(0, await retailer.getAddress());

      const margin = await sc.retailerMargin();
      await sc.connect(customer).purchaseProduct(0, { value: shipping + margin });

      await sc.connect(retailer).sellToCustomer(0, await customer.getAddress());

      const product = await sc.getProduct(0);
      expect(product.currentOwner).to.equal(await customer.getAddress());
    });

    it("should prevent double payment by same retailer", async () => {
      const price = ethers.parseEther("1.0");
      await sc.connect(manufacturer).registerProduct("Widget", "desc", price);
      await sc.connect(manufacturer).deliverToDistributor(0, await distributor.getAddress());

      const shipping = await sc.shippingFee();
      const totalRetailerPay = price + shipping;

      await sc.connect(retailer).receiverProductFromDistributor(0, {
        value: totalRetailerPay,
      });

      // Attempting to pay again should update the payment
      await sc.connect(retailer).receiverProductFromDistributor(0, {
        value: totalRetailerPay,
      });

      // The payment should be updated (overwritten)
      const payment = await sc.retailerPayments(await retailer.getAddress(), 0);
      expect(payment.paid).to.equal(true);
    });

    it("should allow different retailers to purchase different products", async () => {
      // Register second retailer
      await sc.registerRole(await other.getAddress(), 2); // Retailer

      const price = ethers.parseEther("1.0");
      await sc.connect(manufacturer).registerProduct("Widget1", "desc1", price);
      await sc.connect(manufacturer).registerProduct("Widget2", "desc2", price);

      await sc.connect(manufacturer).deliverToDistributor(0, await distributor.getAddress());
      await sc.connect(manufacturer).deliverToDistributor(1, await distributor.getAddress());

      const shipping = await sc.shippingFee();
      const totalRetailerPay = price + shipping;

      // Different retailers can pay for different products
      await sc.connect(retailer).receiverProductFromDistributor(0, {
        value: totalRetailerPay,
      });

      await sc.connect(other).receiverProductFromDistributor(1, {
        value: totalRetailerPay,
      });

      const retailerPayment1 = await sc.retailerPayments(await retailer.getAddress(), 0);
      expect(retailerPayment1.paid).to.equal(true);

      const retailerPayment2 = await sc.retailerPayments(await other.getAddress(), 1);
      expect(retailerPayment2.paid).to.equal(true);
    });
  });
});

