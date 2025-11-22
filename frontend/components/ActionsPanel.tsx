'use client';

import { useState } from 'react';
import { UserPlus, Package, Truck, Store, ShoppingCart, DollarSign } from 'lucide-react';
import * as contract from '@/lib/contract';

interface ActionsPanelProps {
  walletAddress: string;
  userRole: contract.Role | null;
  isOwner: boolean;
  setError: (error: string) => void;
  setSuccess: (success: string) => void;
}

export default function ActionsPanel({ walletAddress, userRole, isOwner, setError, setSuccess }: ActionsPanelProps) {
  const [loading, setLoading] = useState(false);

  const handleTransaction = async (action: () => Promise<any>, successMessage: string) => {
    try {
      setLoading(true);
      setError('');
      const tx = await action();
      await tx.wait(); // Wait for transaction confirmation
      setSuccess(successMessage);
      setTimeout(() => setSuccess(''), 5000);
    } catch (err: any) {
      setError(contract.parseContractError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">Available Actions</h2>

      {/* Owner Actions */}
      {isOwner && (
        <ActionSection title="Owner Actions" icon={<UserPlus className="w-5 h-5" />}>
          <RegisterRoleForm
            onSubmit={handleTransaction}
            loading={loading}
          />
        </ActionSection>
      )}

      {/* Manufacturer Actions */}
      {userRole === contract.Role.Manufacturer && (
        <ActionSection title="Manufacturer Actions" icon={<Package className="w-5 h-5" />}>
          <RegisterProductForm
            onSubmit={handleTransaction}
            loading={loading}
          />
          <DeliverToDistributorForm
            onSubmit={handleTransaction}
            loading={loading}
          />
        </ActionSection>
      )}

      {/* Distributor Actions */}
      {userRole === contract.Role.Distributor && (
        <ActionSection title="Distributor Actions" icon={<Truck className="w-5 h-5" />}>
          <DeliverToRetailerForm
            onSubmit={handleTransaction}
            loading={loading}
          />
        </ActionSection>
      )}

      {/* Retailer Actions */}
      {userRole === contract.Role.Retailer && (
        <ActionSection title="Retailer Actions" icon={<Store className="w-5 h-5" />}>
          <PayForProductForm
            onSubmit={handleTransaction}
            loading={loading}
          />
          <SellToCustomerForm
            onSubmit={handleTransaction}
            loading={loading}
          />
        </ActionSection>
      )}

      {/* Customer Actions */}
      {userRole === contract.Role.Customer && (
        <ActionSection title="Customer Actions" icon={<ShoppingCart className="w-5 h-5" />}>
          <PurchaseProductForm
            onSubmit={handleTransaction}
            loading={loading}
          />
        </ActionSection>
      )}

      {/* Universal Actions */}
      <ActionSection title="Universal Actions" icon={<DollarSign className="w-5 h-5" />}>
        <WithdrawForm
          onSubmit={handleTransaction}
          loading={loading}
        />
      </ActionSection>

      {userRole === null && !isOwner && (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <p className="text-gray-600">You don't have a role assigned yet. Please contact the contract owner.</p>
        </div>
      )}
    </div>
  );
}

function ActionSection({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="bg-gray-50 rounded-lg p-6">
      <div className="flex items-center space-x-2 mb-4">
        {icon}
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
      </div>
      <div className="space-y-4">
        {children}
      </div>
    </div>
  );
}

// Individual Forms

function RegisterRoleForm({ onSubmit, loading }: any) {
  const [address, setAddress] = useState('');
  const [role, setRole] = useState('0');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(
      () => contract.registerRole(address, parseInt(role)),
      'Role registered successfully!'
    );
    setAddress('');
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white p-4 rounded border border-gray-200">
      <h4 className="font-medium text-gray-900 mb-3">Register Role</h4>
      <div className="space-y-3">
        <input
          type="text"
          placeholder="User Address (0x...)"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="0">Manufacturer</option>
          <option value="1">Distributor</option>
          <option value="2">Retailer</option>
          <option value="3">Customer</option>
        </select>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {loading ? 'Processing...' : 'Register Role'}
        </button>
      </div>
    </form>
  );
}

function RegisterProductForm({ onSubmit, loading }: any) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(
      () => contract.registerProduct(name, description, price),
      'Product registered successfully!'
    );
    setName('');
    setDescription('');
    setPrice('');
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white p-4 rounded border border-gray-200">
      <h4 className="font-medium text-gray-900 mb-3">Register Product</h4>
      <div className="space-y-3">
        <input
          type="text"
          placeholder="Product Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <textarea
          placeholder="Product Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <input
          type="number"
          step="0.001"
          placeholder="Price (ETH)"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {loading ? 'Processing...' : 'Register Product'}
        </button>
      </div>
    </form>
  );
}

function DeliverToDistributorForm({ onSubmit, loading }: any) {
  const [productId, setProductId] = useState('');
  const [distributorAddress, setDistributorAddress] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(
      () => contract.deliverToDistributor(parseInt(productId), distributorAddress),
      'Product delivered to distributor!'
    );
    setProductId('');
    setDistributorAddress('');
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white p-4 rounded border border-gray-200">
      <h4 className="font-medium text-gray-900 mb-3">Deliver to Distributor</h4>
      <div className="space-y-3">
        <input
          type="number"
          placeholder="Product ID"
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <input
          type="text"
          placeholder="Distributor Address (0x...)"
          value={distributorAddress}
          onChange={(e) => setDistributorAddress(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {loading ? 'Processing...' : 'Deliver Product'}
        </button>
      </div>
    </form>
  );
}

function DeliverToRetailerForm({ onSubmit, loading }: any) {
  const [productId, setProductId] = useState('');
  const [retailerAddress, setRetailerAddress] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(
      () => contract.deliverToRetailer(parseInt(productId), retailerAddress),
      'Product delivered to retailer!'
    );
    setProductId('');
    setRetailerAddress('');
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white p-4 rounded border border-gray-200">
      <h4 className="font-medium text-gray-900 mb-3">Deliver to Retailer</h4>
      <div className="space-y-3">
        <input
          type="number"
          placeholder="Product ID"
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <input
          type="text"
          placeholder="Retailer Address (0x...)"
          value={retailerAddress}
          onChange={(e) => setRetailerAddress(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {loading ? 'Processing...' : 'Deliver Product'}
        </button>
      </div>
    </form>
  );
}

function PayForProductForm({ onSubmit, loading }: any) {
  const [productId, setProductId] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(
      () => contract.payForProductFromDistributor(parseInt(productId)),
      'Payment sent successfully!'
    );
    setProductId('');
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white p-4 rounded border border-gray-200">
      <h4 className="font-medium text-gray-900 mb-3">Pay for Product</h4>
      <div className="space-y-3">
        <input
          type="number"
          placeholder="Product ID"
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <p className="text-xs text-gray-600">Payment will be calculated automatically (Product Price + Shipping Fee)</p>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {loading ? 'Processing...' : 'Pay for Product'}
        </button>
      </div>
    </form>
  );
}

function SellToCustomerForm({ onSubmit, loading }: any) {
  const [productId, setProductId] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(
      () => contract.sellToCustomer(parseInt(productId), customerAddress),
      'Product sold to customer!'
    );
    setProductId('');
    setCustomerAddress('');
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white p-4 rounded border border-gray-200">
      <h4 className="font-medium text-gray-900 mb-3">Sell to Customer</h4>
      <div className="space-y-3">
        <input
          type="number"
          placeholder="Product ID"
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <input
          type="text"
          placeholder="Customer Address (0x...)"
          value={customerAddress}
          onChange={(e) => setCustomerAddress(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {loading ? 'Processing...' : 'Sell Product'}
        </button>
      </div>
    </form>
  );
}

function PurchaseProductForm({ onSubmit, loading }: any) {
  const [productId, setProductId] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(
      () => contract.purchaseProduct(parseInt(productId)),
      'Product purchased successfully!'
    );
    setProductId('');
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white p-4 rounded border border-gray-200">
      <h4 className="font-medium text-gray-900 mb-3">Purchase Product</h4>
      <div className="space-y-3">
        <input
          type="number"
          placeholder="Product ID"
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <p className="text-xs text-gray-600">Total price will be calculated automatically (Product Price + Shipping + Margin)</p>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {loading ? 'Processing...' : 'Purchase Product'}
        </button>
      </div>
    </form>
  );
}

function WithdrawForm({ onSubmit, loading }: any) {
  const [productId, setProductId] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(
      () => contract.withdraw(parseInt(productId)),
      'Funds withdrawn successfully!'
    );
    setProductId('');
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white p-4 rounded border border-gray-200">
      <h4 className="font-medium text-gray-900 mb-3">Withdraw Earnings</h4>
      <div className="space-y-3">
        <input
          type="number"
          placeholder="Product ID"
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <p className="text-xs text-gray-600">Withdraw your earned balance for this product</p>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 disabled:opacity-50 transition-colors"
        >
          {loading ? 'Processing...' : 'Withdraw Funds'}
        </button>
      </div>
    </form>
  );
}

